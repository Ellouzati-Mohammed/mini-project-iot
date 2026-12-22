import { MqttUnavailableError } from "../errors.js";

const COMMAND_TOPIC = "parking/barriere/commande";
const SUBSCRIPTION = "parking/#";
const SELF_PUBLISH_WINDOW_MS = 2000;

export function createMqttService(client, { state, validator, recorder, onStateChange = () => {} }) {
  const pendingCommandEchoes = new Map();
  let closed = false;

  let connected = false;
  let errorReported = false;

  function record(entry) {
    recorder.audit({ source: "Fog", objectType: "broker", ...entry });
  }

  function setFogStatus(value) {
    if (state.update("parking/status/fog", value)) onStateChange("parking/status/fog", value);
  }

  function subscribe() {
    client.subscribe(SUBSCRIPTION, { qos: 1 }, (error) => {
      if (!error) return;
      console.error("MQTT subscription failed:", error.message);
      record({
        eventType: "ERREUR",
        action: "mqtt_subscribe",
        result: "ANOMALIE",
        reason: error.message,
        resource: SUBSCRIPTION,
      });
    });
  }

  function publish(topic, payload) {
    if (topic !== COMMAND_TOPIC || typeof payload !== "string" || payload.length > 32) {
      return Promise.reject(new Error("Unsupported MQTT publication."));
    }

    if (!client.connected) {
      return Promise.reject(new MqttUnavailableError("MQTT broker is disconnected."));
    }

    return new Promise((resolve, reject) => {
      const echo = { timestamp: Date.now() };
      const values = pendingCommandEchoes.get(payload) ?? [];
      values.push(echo);
      pendingCommandEchoes.set(payload, values);

      echo.timer = setTimeout(() => removeEcho(payload, echo), SELF_PUBLISH_WINDOW_MS);
      echo.timer.unref?.();

      try {
        client.publish(topic, payload, { qos: 0, retain: false }, (error) => {
          if (error) {
            removeEcho(payload, echo);
            reject(new MqttUnavailableError("MQTT publication failed.", { cause: error }));
            return;
          }

          console.log("Commande MQTT envoyée :", payload);
          resolve();
        });
      } catch (error) {
        removeEcho(payload, echo);
        reject(error);
      }
    });
  }

  function removeEcho(payload, echo) {
    clearTimeout(echo.timer);
    const values = pendingCommandEchoes.get(payload) ?? [];
    const index = values.indexOf(echo);

    if (index >= 0) values.splice(index, 1);

    if (values.length) pendingCommandEchoes.set(payload, values);
    else pendingCommandEchoes.delete(payload);
  }

  function consumeOwnEcho(payload) {
    const now = Date.now();
    const values = pendingCommandEchoes.get(payload) ?? [];

    for (const echo of [...values]) {
      if (now - echo.timestamp >= SELF_PUBLISH_WINDOW_MS) {
        removeEcho(payload, echo);
      }
    }

    const active = pendingCommandEchoes.get(payload) ?? [];
    if (active.length === 0) return false;

    removeEcho(payload, active[0]);
    return true;
  }

  function handleMessage(topic, payload) {
    if (topic === COMMAND_TOPIC) {
      const value = payload.toString("utf8");
      if (consumeOwnEcho(value)) return;

      record({
        eventType: "TENTATIVE",
        action: "mqtt_barrier_command_publication",
        result: "DENIED",
        reason: "command_topic_publication_not_requested_by_fog",
        resource: topic,
        source: "Objet non autorisé",
        objectType: "unknown",
        metadata: {
          payloadBytes: payload.length,
          payload: payload.length <= 32 ? value : null,
        },
      });
      return;
    }

    const result = validator.process(topic, payload);

    if (!result.valid) {
      recorder.audit({
        eventType: "ERREUR",
        action: result.reason === "unknown_topic" ? "mqtt_unknown_topic" : "mqtt_invalid_payload",
        result: "ANOMALIE",
        reason: result.reason,
        resource: topic,
        metadata: { payloadBytes: payload.length },
      });
      return;
    }

    console.log(topic, ":", result.value);
  }

  // Only transitions are recorded: retries every 5 s would flood the Cloud.
  function init() {
    client.on("connect", () => {
      console.log("Connecté au broker MQTT");
      connected = true;
      errorReported = false;
      record({ eventType: "CONNEXION", action: "mqtt_connect", result: "OK" });
      subscribe();

      client.publish("parking/status/fog", "online", { qos: 1, retain: true }, (error) => {
        if (error) {
          console.error("Could not publish Fog online status:", error.message);
          record({
            eventType: "ERREUR",
            action: "mqtt_publish_status",
            result: "ANOMALIE",
            reason: error.message,
            resource: "parking/status/fog",
          });
          return;
        }
        setFogStatus("online");
      });
    });

    client.on("close", () => {
      if (!connected || closed) return;
      connected = false;
      setFogStatus("offline");
      record({ eventType: "COUPURE", action: "mqtt_disconnect", result: "ANOMALIE" });
    });

    client.on("error", (error) => {
      console.error("Erreur MQTT :", error.message);
      if (errorReported) return;
      errorReported = true;
      record({
        eventType: "ERREUR",
        action: "mqtt_connection",
        result: "ANOMALIE",
        reason: error.message,
      });
    });

    client.on("message", handleMessage);

    if (client.connected) {
      client.emit("connect");
    }
  }

  function close() {
    if (closed) return;
    closed = true;

    validator.close();

    if (client.connected) {
      client.publish(
        "parking/status/fog",
        "offline",
        { qos: 1, retain: true },
        () => client.end(true)
      );
    } else {
      client.end(true);
    }
  }

  return { init, publish, close };
}
