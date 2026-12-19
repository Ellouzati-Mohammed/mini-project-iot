import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import http from "node:http";
import test from "node:test";
import bcrypt from "bcryptjs";
import WebSocket from "ws";
import request from "supertest";
import { createApp } from "../src/app.js";
import { MqttUnavailableError } from "../src/errors.js";
import { createParkingState } from "../src/services/parkingState.js";
import { createParkingValidator, validateParkingMessage } from "../src/services/parkingValidator.js";
import { createMqttService } from "../src/services/mqttService.js";
import { createWebSocketService } from "../src/services/websocketService.js";

const secret = "test-jwt-secret-that-is-long-enough-for-validation";
const env = {
  JWT_SECRET: secret,
  ADMIN_USERNAME: "admin",
  ADMIN_PASSWORD: "admin-password-for-tests",
  CLIENT_USERNAME: "client",
  CLIENT_PASSWORD: "client-password-for-tests",
  BARRIER_COOLDOWN_MS: "1000",
};

async function createFixture({ publish } = {}) {
  const users = new Map([
    ["admin", {
      id: 1,
      username: "admin",
      passwordHash: await bcrypt.hash(env.ADMIN_PASSWORD, 4),
      role: "ADMIN",
    }],
    ["client", {
      id: 2,
      username: "client",
      passwordHash: await bcrypt.hash(env.CLIENT_PASSWORD, 4),
      role: "CLIENT",
    }],
  ]);
  const logs = [];
  let nextAuditId = 1;
  const userRepository = {
    async findByUsername(username) {
      return users.get(username) ?? null;
    },
  };
  const auditRepository = {
    async create(entry) {
      const row = {
        id: nextAuditId++,
        actor_id: entry.actorId,
        actor_username: entry.actorUsername,
        event_type: entry.eventType,
        action: entry.action,
        result: entry.result,
        reason: entry.reason,
        resource: entry.resource,
        metadata_json: entry.metadata ? JSON.stringify(entry.metadata) : null,
        metadata: entry.metadata,
        ip_address: entry.ipAddress,
        created_at: new Date().toISOString(),
      };
      logs.push(row);
      return row;
    },
    async list({ filters = {}, limit = 50, offset = 0 }) {
      const matching = logs.filter((row) =>
        (!filters.eventType || row.event_type === filters.eventType) &&
        (!filters.result || row.result === filters.result) &&
        (!filters.actorUsername || row.actor_username === filters.actorUsername) &&
        (!filters.from || row.created_at >= filters.from) &&
        (!filters.to || row.created_at <= filters.to)
      );
      return { items: matching.slice(offset, offset + limit), total: matching.length };
    },
  };
  const state = createParkingState({ capacity: 2 });
  const publications = [];
  const services = createApp({
    userRepository,
    auditRepository,
    state,
    env,
    publish: publish ?? (async (...publication) => publications.push(publication)),
  });

  async function login(username, password) {
    const response = await request(services.app)
      .post("/api/auth/login")
      .send({ username, password })
      .expect(200);
    return response.body;
  }

  return {
    ...services,
    state,
    publications,
    login,
    close() {},
  };
}

function nextMessage(socket, expected = "a WebSocket message") {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      cleanup();
      reject(new Error(`Timed out waiting for ${expected}.`));
    }, 5000);
    const onMessage = (data) => {
      cleanup();
      resolve(JSON.parse(data.toString()));
    };
    const onError = (error) => {
      cleanup();
      reject(error);
    };
    const cleanup = () => {
      clearTimeout(timer);
      socket.off("message", onMessage);
      socket.off("error", onError);
    };
    socket.once("message", onMessage);
    socket.once("error", onError);
  });
}

async function nextMessageOfType(socket, type, label = type) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      cleanup();
      reject(new Error(`Timed out waiting for WebSocket ${label}.`));
    }, 5000);
    const onMessage = (data) => {
      const message = JSON.parse(data.toString());
      if (message.type !== type) return;
      cleanup();
      resolve(message);
    };
    const onError = (error) => {
      cleanup();
      reject(error);
    };
    const cleanup = () => {
      clearTimeout(timer);
      socket.off("message", onMessage);
      socket.off("error", onError);
    };
    socket.on("message", onMessage);
    socket.once("error", onError);
  });
}

test("parking API requires authentication, ADMIN control, and permits only exception openings when full", async () => {
  const fixture = await createFixture();
  try {
    await request(fixture.app).get("/api/parking").expect(401);
    const client = await fixture.login(env.CLIENT_USERNAME, env.CLIENT_PASSWORD);
    await request(fixture.app)
      .post("/api/parking/barriere")
      .set("Authorization", `Bearer ${client.token}`)
      .send({ commande: "ouvrir" })
      .expect(403);

    fixture.state.update("parking/place1", "occupee");
    fixture.state.update("parking/place2", "occupee");
    const admin = await fixture.login(env.ADMIN_USERNAME, env.ADMIN_PASSWORD);
    await request(fixture.app)
      .post("/api/parking/barriere")
      .set("Authorization", `Bearer ${admin.token}`)
      .send({ commande: "unexpected" })
      .expect(400);
    const denied = await request(fixture.app)
      .post("/api/parking/barriere")
      .set("Authorization", `Bearer ${admin.token}`)
      .send({ commande: "ouvrir" })
      .expect(403);
    assert.equal(denied.body.error.code, "DENIED");

    const exception = await request(fixture.app)
      .post("/api/parking/barriere")
      .set("Authorization", `Bearer ${admin.token}`)
      .send({ commande: "ouvrir", motif: "sortie" })
      .expect(200);
    assert.equal(exception.body.commande, "sortie");
    assert.deepEqual(fixture.publications, [["parking/barriere/commande", "sortie"]]);

    const audit = await request(fixture.app)
      .get("/api/audit?eventType=TENTATIVE&limit=201")
      .set("Authorization", `Bearer ${admin.token}`)
      .expect(200);
    assert.equal(audit.body.limit, 200);
    assert.equal(audit.body.total, 1);
  } finally {
    fixture.close();
  }
});

test("REST reports broker publication failure as service unavailable", async () => {
  const fixture = await createFixture({
    publish: async () => {
      throw new MqttUnavailableError("MQTT broker is disconnected.");
    },
  });
  try {
    fixture.state.update("parking/place1", "libre");
    fixture.state.update("parking/place2", "libre");
    const admin = await fixture.login(env.ADMIN_USERNAME, env.ADMIN_PASSWORD);
    const failure = await request(fixture.app)
      .post("/api/parking/barriere")
      .set("Authorization", `Bearer ${admin.token}`)
      .send({ commande: "ouvrir" })
      .expect(503);
    assert.equal(failure.body.error.code, "DENIED");
  } finally {
    fixture.close();
  }
});

test("normal opening requires known capacity and service-level cooldown limits requests", async () => {
  const fixture = await createFixture();
  try {
    const admin = await fixture.login(env.ADMIN_USERNAME, env.ADMIN_PASSWORD);
    const headers = { Authorization: `Bearer ${admin.token}` };
    const unknown = await request(fixture.app)
      .post("/api/parking/barriere")
      .set(headers)
      .send({ action: "open" })
      .expect(403);
    assert.equal(unknown.body.error.code, "DENIED");

    fixture.state.update("parking/place1", "libre");
    fixture.state.update("parking/place2", "occupee");
    await request(fixture.app)
      .post("/api/parking/barriere")
      .set(headers)
      .send({ action: "open" })
      .expect(200);

    const limited = await request(fixture.app)
      .post("/api/parking/barriere")
      .set(headers)
      .send({ commande: "fermer" })
      .expect(429);
    assert.equal(limited.body.error.code, "RATE_LIMITED");
    assert.deepEqual(fixture.publications, [["parking/barriere/commande", "ouvrir"]]);
  } finally {
    fixture.close();
  }
});

test("WebSocket auth-message and JWT-query clients share the ADMIN-only barrier service", async () => {
  const fixture = await createFixture();
  const server = http.createServer(fixture.app);
  const sockets = [];
  const webSocketService = createWebSocketService(server, {
    state: fixture.state,
    authService: fixture.authService,
    barrierService: fixture.barrierService,
    auditService: fixture.auditService,
  });

  try {
    fixture.state.update("parking/place1", "libre");
    fixture.state.update("parking/place2", "libre");
    await new Promise((resolve) => server.listen(0, resolve));
    const url = `ws://127.0.0.1:${server.address().port}/`;
    const client = await fixture.login(env.CLIENT_USERNAME, env.CLIENT_PASSWORD);
    const clientSocket = new WebSocket(url);
    sockets.push(clientSocket);
    await new Promise((resolve, reject) => {
      clientSocket.once("open", resolve);
      clientSocket.once("error", reject);
    });
    const clientSnapshot = nextMessage(clientSocket, "client snapshot");
    clientSocket.send(JSON.stringify({ type: "auth", token: client.token }));
    assert.equal((await clientSnapshot).type, "snapshot");
    const clientCommand = nextMessageOfType(clientSocket, "command_result", "client command result");
    clientSocket.send(JSON.stringify({ type: "barrier_command", action: "open" }));
    assert.equal((await clientCommand).status, "DENIED");
    const clientClosed = new Promise((resolve) => clientSocket.once("close", resolve));
    clientSocket.close();
    await clientClosed;

    const admin = await fixture.login(env.ADMIN_USERNAME, env.ADMIN_PASSWORD);
    const adminSocket = new WebSocket(`${url}?token=${encodeURIComponent(admin.token)}`);
    sockets.push(adminSocket);
    const adminSnapshot = nextMessage(adminSocket, "admin snapshot");
    await new Promise((resolve, reject) => {
      adminSocket.once("open", resolve);
      adminSocket.once("error", reject);
    });
    assert.equal((await adminSnapshot).type, "snapshot");
    const adminCommand = nextMessageOfType(adminSocket, "command_result", "admin command result");
    adminSocket.send(JSON.stringify({ type: "barrier_command", action: "open" }));
    const result = await adminCommand;
    assert.equal(result.status, "OK");
    assert.deepEqual(fixture.publications, [["parking/barriere/commande", "ouvrir"]]);
    const adminClosed = new Promise((resolve) => adminSocket.once("close", resolve));
    adminSocket.close();
    await adminClosed;
  } finally {
    for (const socket of sockets) {
      if (socket.readyState !== WebSocket.CLOSED) socket.terminate();
    }
    webSocketService.close();
    if (server.listening) await new Promise((resolve) => server.close(resolve));
    fixture.close();
  }
});

test("MQTT payloads are exact and place changes are debounced with one anomaly per flip burst", async () => {
  const state = createParkingState();
  const anomalies = [];
  const validator = createParkingValidator({
    state,
    debounceMs: 20,
    onAnomaly: (event) => anomalies.push(event),
  });
  try {
    assert.deepEqual(validateParkingMessage("parking/place1", Buffer.from("occupée")), {
      valid: false,
      reason: "invalid_payload",
    });
    assert.equal(validator.process("parking/place1", Buffer.from("occupee")).committed, true);
    validator.process("parking/place1", Buffer.from("libre"));
    validator.process("parking/place1", Buffer.from("occupee"));
    validator.process("parking/place1", Buffer.from("libre"));
    validator.process("parking/place1", Buffer.from("occupee"));
    assert.equal(anomalies.length, 1);
    assert.equal(state.places.place1, "occupee");

    validator.process("parking/place1", Buffer.from("libre"));
    await new Promise((resolve) => setTimeout(resolve, 30));
    assert.equal(state.places.place1, "libre");
  } finally {
    validator.close();
  }
});

test("MQTT service subscribes to parking topics and audits invalid and unauthorized publications", async () => {
  const fixture = await createFixture();
  const client = new EventEmitter();
  const subscriptions = [];
  const publications = [];
  client.connected = false;
  client.subscribe = (topic, options, callback) => {
    subscriptions.push({ topic, options });
    callback(null);
  };
  client.publish = (topic, payload, options, callback) => {
    publications.push({ topic, payload, options });
    callback(null);
  };
  client.end = () => {};
  const validator = createParkingValidator({
    state: fixture.state,
    debounceMs: 0,
    onAnomaly: (details) => fixture.auditService.log(details),
  });
  const mqttService = createMqttService(client, {
    state: fixture.state,
    validator,
    auditService: fixture.auditService,
  });

  try {
    mqttService.init();
    client.connected = true;
    client.emit("connect");
    client.emit("message", "parking/place1", Buffer.from("occupied"));
    client.emit("message", "parking/place3", Buffer.from("libre"));
    client.emit("message", "parking/barriere/commande", Buffer.from("ouvrir"));
    await mqttService.publish("parking/barriere/commande", "sortie");
    client.emit("message", "parking/barriere/commande", Buffer.from("sortie"));

    assert.deepEqual(subscriptions, [{ topic: "parking/#", options: { qos: 1 } }]);
    assert.ok(publications.some(({ topic, payload }) => topic === "parking/status/fog" && payload === "online"));
    assert.ok(publications.some(({ topic, payload, options }) =>
      topic === "parking/barriere/commande" && payload === "sortie" && options.qos === 0,
    ));

    const audit = await fixture.auditService.list({ filters: {}, limit: 50, offset: 0 });
    assert.ok(audit.items.some((entry) => entry.event_type === "ANOMALIE" && entry.resource === "parking/place3"));
    assert.ok(audit.items.some((entry) => entry.event_type === "ANOMALIE" && entry.resource === "parking/place1"));
    assert.equal(
      audit.items.filter((entry) => entry.event_type === "TENTATIVE" && entry.resource === "parking/barriere/commande").length,
      1,
    );
  } finally {
    mqttService.close();
    fixture.close();
  }
});
