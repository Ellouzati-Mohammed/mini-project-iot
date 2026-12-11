import mqtt from "mqtt";

const mqttUrl = process.env.MQTT_URL || "mqtt://localhost:1883";

export const mqttClient = mqtt.connect(mqttUrl, {
  reconnectPeriod: 5000
});

mqttClient.on("connect", () => {
  console.log("Connecté au broker MQTT");
});

mqttClient.on("error", (error) => {
  console.error("Erreur MQTT :", error.message);
});