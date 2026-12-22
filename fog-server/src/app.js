import http from "node:http";
import express from "express";
import cors from "cors";

import { createUserStore } from "./auth/users.js";
import { createAuthService } from "./auth/authService.js";
import { createCloudClient } from "./cloud/cloudClient.js";
import { createRecorder } from "./cloud/recorder.js";
import { createParkingState } from "./parking/state.js";
import { createParkingValidator } from "./parking/validator.js";
import { createBarrierService } from "./parking/barrierService.js";
import { createMqttService } from "./mqtt/mqttService.js";
import { createWebSocketService } from "./ws/websocketService.js";
import { createMiddleware, errorHandler } from "./http/middleware.js";
import { createAuthRoutes } from "./http/authRoutes.js";
import { createParkingRoutes } from "./http/parkingRoutes.js";
import { createAuditRoutes } from "./http/auditRoutes.js";

// Builds and connects every part of the Fog. Nothing listens until index.js says so.
export function createFog({ config, mqttClient, env = process.env }) {
  const cloud = createCloudClient(config.cloud);
  const state = createParkingState({ capacity: config.capacity });
  const recorder = createRecorder({ cloud, state });
  const authService = createAuthService(createUserStore(config.users), config.jwt);

  let webSocket;
  function onStateChange(topic, value) {
    recorder.stateChange(topic, value);
    webSocket.broadcastState();
  }

  const validator = createParkingValidator({
    state,
    debounceMs: config.debounceMs,
    onAnomaly: (details) => recorder.audit(details),
    onChange: onStateChange,
  });
  const mqttService = createMqttService(mqttClient, { state, validator, recorder, onStateChange });
  const barrierService = createBarrierService({
    state,
    recorder,
    env,
    publish: mqttService.publish,
  });

  const app = express();
  app.use(cors());
  app.use(express.json({ limit: "10kb" }));

  const middleware = createMiddleware({ authService, recorder });
  app.get("/health", (req, res) => res.json({ status: "ok", cloudPending: cloud.pending() }));
  app.use("/api/auth", createAuthRoutes({ authService, recorder, ...middleware }));
  app.use("/api/parking", createParkingRoutes({ state, barrierService, ...middleware }));
  app.use("/api/audit", createAuditRoutes({ cloud, ...middleware }));
  app.use(errorHandler);

  const server = http.createServer(app);
  webSocket = createWebSocketService(server, { state, authService, barrierService, recorder });

  return {
    app,
    server,
    state,
    cloud,
    recorder,
    start() {
      mqttService.init();
      void cloud.flush();
    },
    close() {
      mqttService.close();
      webSocket.close();
      cloud.close();
      server.close();
    },
  };
}
