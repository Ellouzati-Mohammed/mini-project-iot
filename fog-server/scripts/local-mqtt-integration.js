import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import "dotenv/config";
import { connect } from "mqtt";

const fogDirectory = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const repositoryRoot = resolve(fogDirectory, "..");
const apiBaseUrl = `http://127.0.0.1:${process.env.PORT ?? 3000}`;
const cooldownMs = Number(process.env.BARRIER_COOLDOWN_MS ?? 3000);
const debounceMs = Number(process.env.DEBOUNCE_MS ?? 300);
const VALID_PLACE_STATES = new Set(["libre", "occupee"]);
const clients = [];
const pc2Messages = [];

function readMacro(relativePath, name) {
  const file = readFileSync(resolve(repositoryRoot, relativePath), "utf8");
  const line = file.split(/\r?\n/).find((row) => row.startsWith(`#define ${name} `));
  const match = line?.match(/"((?:\\.|[^"\\])*)"/);
  if (!match) throw new Error(`Missing ${name} in ${relativePath}.`);
  return JSON.parse(`"${match[1]}"`);
}

function makeClient(username, password, willTopic) {
  const client = connect(process.env.MQTT_URL, {
    username,
    password,
    clientId: `local-integration-${username}-${process.pid}`,
    reconnectPeriod: 0,
    connectTimeout: 5000,
    will: {
      topic: willTopic,
      payload: "offline",
      qos: 1,
      retain: true,
    },
  });
  clients.push(client);
  client.on("error", (error) => {
    if (client.connected) console.error(`${username} MQTT error:`, error.message);
  });
  return client;
}

function waitForConnect(client, username) {
  return new Promise((resolveConnect, reject) => {
    const timer = setTimeout(() => {
      cleanup();
      reject(new Error(`${username} could not authenticate to Mosquitto in time.`));
    }, 7000);
    const onConnect = () => {
      cleanup();
      resolveConnect();
    };
    const onError = (error) => {
      cleanup();
      reject(new Error(`${username} MQTT connection failed: ${error.message}`));
    };
    const cleanup = () => {
      clearTimeout(timer);
      client.off("connect", onConnect);
      client.off("error", onError);
    };
    client.once("connect", onConnect);
    client.once("error", onError);
  });
}

function publish(client, topic, payload, options = {}) {
  return new Promise((resolvePublish, reject) => {
    client.publish(topic, payload, options, (error) => {
      if (error) reject(error);
      else resolvePublish();
    });
  });
}

function waitForPc2Message(topic, payload, timeoutMs = 5000) {
  const existingIndex = pc2Messages.findIndex(
    (message) => message.topic === topic && message.payload === payload,
  );
  if (existingIndex >= 0) {
    return Promise.resolve(pc2Messages.splice(existingIndex, 1)[0]);
  }

  return new Promise((resolveMessage, reject) => {
    const timer = setTimeout(() => {
      cleanup();
      reject(new Error(`PC2 simulator did not receive expected message on ${topic}.`));
    }, timeoutMs);
    const onMessage = (message) => {
      if (message.topic !== topic || message.payload !== payload) return;
      cleanup();
      resolveMessage(message);
    };
    const cleanup = () => {
      clearTimeout(timer);
      const index = pc2Waiters.indexOf(onMessage);
      if (index >= 0) pc2Waiters.splice(index, 1);
    };
    pc2Waiters.push(onMessage);
  });
}

const pc2Waiters = [];

function postPc2Message(topic, payload) {
  const message = { topic, payload };
  pc2Messages.push(message);
  for (const waiter of [...pc2Waiters]) waiter(message);
}

async function getState(token) {
  const response = await fetch(`${apiBaseUrl}/api/parking`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!response.ok) throw new Error(`Fog state request failed with HTTP ${response.status}.`);
  return response.json();
}

async function waitForState(token, predicate, description) {
  const deadline = Date.now() + 5000;
  while (Date.now() < deadline) {
    const state = await getState(token);
    if (predicate(state)) return state;
    await new Promise((resolveDelay) => setTimeout(resolveDelay, 50));
  }
  throw new Error(`Fog did not reach expected state: ${description}.`);
}

async function barrierRequest(token, body) {
  return fetch(`${apiBaseUrl}/api/parking/barriere`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
}

async function main() {
  if (!process.env.ADMIN_USERNAME || !process.env.ADMIN_PASSWORD) {
    throw new Error("Set ADMIN_USERNAME and ADMIN_PASSWORD in fog-server/.env.");
  }
  const health = await fetch(`${apiBaseUrl}/health`);
  if (!health.ok) throw new Error("Start the Fog server before running this integration check.");

  const originalLogin = await fetch(`${apiBaseUrl}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      username: process.env.ADMIN_USERNAME,
      password: process.env.ADMIN_PASSWORD,
    }),
  });
  if (!originalLogin.ok) throw new Error("Fog admin login failed; check the local .env settings.");
  const { token } = await originalLogin.json();
  const originalState = await getState(token);

  const pc1 = makeClient(
    "pc1",
    readMacro("PC1/esp32-places/include/secrets.h", "MQTT_PASSWORD"),
    "parking/status/pc1",
  );
  const pc2 = makeClient(
    "pc2",
    readMacro("PC2/esp32-acces/include/secrets.h", "MQTT_PASSWORD"),
    "parking/status/pc2",
  );

  try {
    await Promise.all([waitForConnect(pc1, "pc1"), waitForConnect(pc2, "pc2")]);
    pc2.on("message", (topic, payload) => {
      const value = payload.toString("utf8");
      postPc2Message(topic, value);

      if (topic === "parking/barriere/commande") {
        const barrierState = value === "fermer"
          ? "ferme"
          : ["ouvrir", "sortie", "urgence"].includes(value)
            ? "ouvert"
            : null;
        if (barrierState) {
          void publish(pc2, "parking/barriere/etat", barrierState, {
            qos: 1,
            retain: true,
          }).catch((error) => {
            console.error("PC2 simulator could not publish barrier state:", error.message);
          });
        }
      }
    });
    await new Promise((resolveSubscribe, reject) => {
      pc2.subscribe(
        ["parking/place1", "parking/place2", "parking/barriere/commande"],
        { qos: 1 },
        (error) => (error ? reject(error) : resolveSubscribe()),
      );
    });

    await Promise.all([
      publish(pc1, "parking/status/pc1", "online", { qos: 1, retain: true }),
      publish(pc2, "parking/status/pc2", "online", { qos: 1, retain: true }),
      publish(pc1, "parking/place1", "libre", { qos: 0, retain: true }),
      publish(pc1, "parking/place2", "libre", { qos: 0, retain: true }),
    ]);
    await waitForState(
      token,
      (state) => state.places.place1 === "libre" &&
        state.places.place2 === "libre" &&
        state.status.pc1 === "online" &&
        state.status.pc2 === "online",
      "PC1/PC2 online and both places free",
    );
    console.log("PC1 -> broker -> Fog: authenticated retained place updates received");
    await waitForPc2Message("parking/place1", "libre");
    await waitForPc2Message("parking/place2", "libre");
    console.log("Broker -> PC2: retained place updates received");

    const normalOpen = await barrierRequest(token, { commande: "ouvrir" });
    assert.equal(normalOpen.status, 200, "normal open should be allowed with available capacity");
    await waitForPc2Message("parking/barriere/commande", "ouvrir");
    await waitForState(token, (state) => state.barriere === "ouvert", "barrier open state");
    console.log("Fog -> broker -> PC2: normal open command received");

    await new Promise((resolveDelay) => setTimeout(resolveDelay, cooldownMs + 100));
    await Promise.all([
      publish(pc1, "parking/place1", "occupee", { qos: 0, retain: true }),
      publish(pc1, "parking/place2", "occupee", { qos: 0, retain: true }),
    ]);
    await waitForState(
      token,
      (state) => state.places.place1 === "occupee" && state.places.place2 === "occupee",
      "parking full",
    );
    const fullOpen = await barrierRequest(token, { commande: "ouvrir" });
    assert.equal(fullOpen.status, 403, "normal open should be denied when full");
    console.log("Fog capacity check: normal opening denied when full");

    const exitOpen = await barrierRequest(token, { commande: "ouvrir", motif: "sortie" });
    assert.equal(exitOpen.status, 200, "ADMIN exit exception should be accepted");
    await waitForPc2Message("parking/barriere/commande", "sortie");
    console.log("Fog -> broker -> PC2: sortie exception command received");

    await new Promise((resolveDelay) => setTimeout(resolveDelay, cooldownMs + 100));
    const emergencyOpen = await barrierRequest(token, { commande: "ouvrir", motif: "urgence" });
    assert.equal(emergencyOpen.status, 200, "ADMIN emergency exception should be accepted");
    await waitForPc2Message("parking/barriere/commande", "urgence");
    console.log("Fog -> broker -> PC2: urgence exception command received");

    await new Promise((resolveDelay) => setTimeout(resolveDelay, cooldownMs + 100));
    const closeBarrier = await barrierRequest(token, { commande: "fermer" });
    assert.equal(closeBarrier.status, 200, "ADMIN close command should be accepted");
    await waitForPc2Message("parking/barriere/commande", "fermer");
    await waitForState(token, (state) => state.barriere === "ferme", "barrier closed state");
    console.log("Fog -> broker -> PC2: close command received");

    const originalPlace1 = originalState.places.place1;
    const originalPlace2 = originalState.places.place2;
    if (VALID_PLACE_STATES.has(originalPlace1)) {
      await publish(pc1, "parking/place1", originalPlace1, { qos: 0, retain: true });
    }
    if (VALID_PLACE_STATES.has(originalPlace2)) {
      await publish(pc1, "parking/place2", originalPlace2, { qos: 0, retain: true });
    }
    await waitForState(
      token,
      (state) =>
        (!VALID_PLACE_STATES.has(originalPlace1) || state.places.place1 === originalPlace1) &&
        (!VALID_PLACE_STATES.has(originalPlace2) || state.places.place2 === originalPlace2),
      "original retained place states restored",
    );

    const probePayload = "acl-check-not-a-barrier-command";
    await publish(pc1, "parking/barriere/commande", probePayload, { qos: 1, retain: false }).catch(() => {});
    await new Promise((resolveDelay) => setTimeout(resolveDelay, 500));
    assert.equal(
      pc2Messages.some((message) => message.topic === "parking/barriere/commande" && message.payload === probePayload),
      false,
      "PC1 must not publish barrier commands",
    );
    console.log("Broker ACL: PC1 barrier-command publication was not delivered");

    if (VALID_PLACE_STATES.has(originalPlace1)) {
      const forgedState = originalPlace1 === "libre" ? "occupee" : "libre";
      await publish(pc2, "parking/place1", forgedState, { qos: 1, retain: false }).catch(() => {});
      await new Promise((resolveDelay) => setTimeout(resolveDelay, debounceMs + 400));
      const finalState = await getState(token);
      assert.equal(finalState.places.place1, originalPlace1, "PC2 must not publish place states");
      console.log("Broker ACL: PC2 place-state publication was not applied");
    }

    await Promise.all([
      publish(pc1, "parking/status/pc1", "offline", { qos: 1, retain: true }),
      publish(pc2, "parking/status/pc2", "offline", { qos: 1, retain: true }),
    ]);
    await waitForState(
      token,
      (state) => state.status.pc1 === "offline" && state.status.pc2 === "offline",
      "simulated devices offline",
    );
    console.log("Local MQTT integration check passed (client simulators; no ESP32 hardware actuated).");
  } finally {
    if (pc1.connected) {
      for (const place of ["place1", "place2"]) {
        const originalValue = originalState.places[place];
        if (VALID_PLACE_STATES.has(originalValue)) {
          await publish(pc1, `parking/${place}`, originalValue, {
            qos: 0,
            retain: true,
          }).catch(() => {});
        }
      }
      await publish(pc1, "parking/status/pc1", "offline", {
        qos: 1,
        retain: true,
      }).catch(() => {});
    }
    if (pc2.connected) {
      await publish(pc2, "parking/status/pc2", "offline", {
        qos: 1,
        retain: true,
      }).catch(() => {});
    }
    for (const client of clients) client.end(true);
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
