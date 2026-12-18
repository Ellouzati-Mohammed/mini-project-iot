import "dotenv/config";

import express from "express";
import cors from "cors";
import http from "http";

import parkingRoutes from "./src/routes/parkingRoutes.js";
import { initMqtt } from "./src/services/mqttService.js";
import { initWebSocket } from "./src/services/websocketService.js";
import { publishBarrierCommand } from "./src/services/mqttService.js";

const app = express();

app.use(cors());
app.use(express.json());

app.use("/api/parking", parkingRoutes);

const server = http.createServer(app);

initMqtt();

initWebSocket(server, (command) => {
  const success = publishBarrierCommand(command);

  if (!success) {
    console.log("Impossible d'envoyer la commande :", command);
  }
});

const PORT = process.env.PORT || 3000;

server.listen(PORT,'0.0.0.0', () => {
  console.log(`Fog Server démarré sur le port ${PORT}`);
});