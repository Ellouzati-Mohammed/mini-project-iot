import "dotenv/config";

import http from "node:http";
import { createApp } from "./src/app.js";
import { createMqttClient } from "./src/config/mqtt.js";
import { createDatabase } from "./src/config/database.js";
import { createMqttService } from "./src/services/mqttService.js";
import { createParkingState } from "./src/services/parkingState.js";
import { createParkingValidator } from "./src/services/parkingValidator.js";
import { broadcastState, createWebSocketService } from "./src/services/websocketService.js";

const port = Number(process.env.PORT ?? 3000);
const database = await createDatabase();
const state = createParkingState({
  capacity: Number(process.env.PARKING_CAPACITY ?? 2),
});
let mqttService;
const appServices = createApp({
  database,
  state,
  env: process.env,
  publish: (...args) => {
    if (!mqttService) throw new Error("MQTT service is not ready.");
    return mqttService.publish(...args);
  },
});
const server = http.createServer(appServices.app);
const mqttClient = createMqttClient(process.env);
mqttService = createMqttService(mqttClient, {
  state,
  validator: createParkingValidator({
    state,
    debounceMs: Number(process.env.DEBOUNCE_MS ?? 300),
    onAnomaly: (details) => {
      try {
        appServices.auditService.log(details);
      } catch (error) {
        console.error("Could not persist parking anomaly:", error);
      }
    },
    onUpdate: () => broadcastState(state),
  }),
  auditService: appServices.auditService,
});

const webSocketService = createWebSocketService(server, {
  state,
  authService: appServices.authService,
  barrierService: appServices.barrierService,
  auditService: appServices.auditService,
});
mqttService.init();

server.listen(port, "0.0.0.0", () => {
  console.log(`Fog Server démarré sur le port ${port}`);
});

function shutdown() {
  mqttService.close();
  webSocketService.close();
  server.close(() => {
    database.close();
    process.exit(0);
  });
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
