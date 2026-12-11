import { mqttClient } from "../config/mqtt.js";
import { parkingState } from "./parkingState.js";
import { broadcastState } from "./websocketService.js";

export function initMqtt() {
  mqttClient.on("connect", () => {
    mqttClient.subscribe([
      "parking/place1",
      "parking/place2",
      "parking/barriere/etat"
    ]);
  });

  mqttClient.on("message", (topic, message) => {
    const value = message.toString().trim();

    switch (topic) {
      case "parking/place1":
        parkingState.places.place1 = value;
        break;

      case "parking/place2":
        parkingState.places.place2 = value;
        break;

      case "parking/barriere/etat":
        parkingState.barriere = value;
        break;

      default:
        return;
    }

    console.log(topic, ":", value);

    broadcastState(parkingState);
  });
}

export function publishBarrierCommand(command) {
  if (!["ouvrir", "fermer"].includes(command)) {
    return false;
  }

  if (!mqttClient.connected) {
    return false;
  }

  mqttClient.publish(
    "parking/barriere/commande",
    command
  );

  console.log("Commande envoyée :", command);

  return true;
}