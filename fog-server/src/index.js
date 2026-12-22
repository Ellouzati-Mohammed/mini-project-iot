import "dotenv/config";

import { createFog } from "./app.js";
import { loadConfig } from "./config/env.js";
import { createMqttClient } from "./mqtt/client.js";

const config = loadConfig();
const fog = createFog({ config, mqttClient: createMqttClient(process.env) });

fog.start();
fog.server.listen(config.port, "0.0.0.0", () => {
  console.log(`Fog Server démarré sur le port ${config.port} (Cloud : ${config.cloud.url})`);
});

function shutdown() {
  fog.close();
  // Leave the MQTT "offline" message time to go out.
  setTimeout(() => process.exit(0), 500);
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
