import mqtt from "mqtt";

export function createMqttClient(env = process.env) {
  const mqttUrl = env.MQTT_URL || "mqtt://localhost:1883";
  const options = {
    clientId: env.MQTT_CLIENT_ID || "parking-fog-server",
    reconnectPeriod: 5000,
    will: {
      topic: "parking/status/fog",
      payload: "offline",
      qos: 1,
      retain: true,
    },
  };

  if (env.MQTT_USERNAME) options.username = env.MQTT_USERNAME;
  if (env.MQTT_PASSWORD) options.password = env.MQTT_PASSWORD;

  return mqtt.connect(mqttUrl, options);
}