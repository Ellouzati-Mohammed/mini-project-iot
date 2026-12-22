import { commandPayloadFor, normalizeBarrierRequest } from "./commands.js";
import { MqttUnavailableError } from "../errors.js";

const TOPIC = "parking/barriere/commande";

export function createBarrierService({ state, recorder, publish, env = process.env }) {
  const cooldownMs = Number(env.BARRIER_COOLDOWN_MS || 3000);

  if (!Number.isFinite(cooldownMs) || cooldownMs < 0) {
    throw new Error("BARRIER_COOLDOWN_MS must be a non-negative number.");
  }

  // Fail at startup if a configured command payload is invalid.
  for (const motif of ["normal", "sortie", "urgence"]) {
    commandPayloadFor({ type: "open", motif }, env);
  }

  const lastRequestByUser = new Map();

  async function handleRequest(user, body, { ipAddress } = {}) {
    const request = normalizeBarrierRequest(body);
    const action = !request
      ? "barrier_request"
      : request.type === "open" ? "barrier_open" : "barrier_close";

    function finish(status, { reason, code, ...extra } = {}) {
      recorder.audit({
        actor: user,
        eventType: code === "mqtt_unavailable" ? "ERREUR" : "TENTATIVE",
        action,
        result: status,
        reason: code,
        resource: TOPIC,
        source: "Mobile",
        objectType: "client_mobile",
        ipAddress,
        metadata: extra,
      });
      return { status, reason, ...extra };
    }

    if (!request) {
      return finish("ANOMALIE", {
        code: "invalid_command_or_motif",
        reason: "Invalid barrier command or motif.",
      });
    }

    if (user?.role !== "ADMIN") {
      return finish("DENIED", {
        code: "admin_role_required",
        reason: "Only an authenticated ADMIN can control the barrier.",
      });
    }

    const now = Date.now();
    if (now - (lastRequestByUser.get(user.id) ?? -Infinity) < cooldownMs) {
      return finish("RATE_LIMITED", {
        code: "barrier_cooldown",
        reason: "Please wait before sending another barrier command.",
      });
    }

    // Capacity lock: a normal opening needs known sensors and a free spot.
    if (request.type === "open" && request.motif === "normal") {
      if (state.occupied >= state.capacity) {
        return finish("DENIED", { code: "parking_full", reason: "The parking is full." });
      }
      if (Object.values(state.places).includes("inconnue")) {
        return finish("DENIED", {
          code: "sensor_state_unknown",
          reason: "A sensor state is still unknown.",
        });
      }
    }

    const command = commandPayloadFor(request, env);

    try {
      await publish(TOPIC, command);
    } catch (error) {
      if (!(error instanceof MqttUnavailableError)) throw error;
      return finish("DENIED", { code: "mqtt_unavailable", reason: "MQTT broker is unavailable." });
    }

    lastRequestByUser.set(user.id, now);
    return finish("OK", { command, motif: request.motif ?? null });
  }

  return { handleRequest };
}
