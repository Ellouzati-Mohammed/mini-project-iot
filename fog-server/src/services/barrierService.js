
import { commandPayloadFor, normalizeBarrierRequest } from "./commandValidator.js";
import { MqttUnavailableError } from "../errors.js";

const RESULT = {
  OK: "OK",
  DENIED: "DENIED",
  RATE_LIMITED: "RATE_LIMITED",
  ANOMALIE: "ANOMALIE",
};

export function createBarrierService({
  state,
  auditService,
  publish,
  env = process.env,
  cooldownMs = Number(env.BARRIER_COOLDOWN_MS ?? 3000),
}) {
  if (!Number.isFinite(cooldownMs) || cooldownMs < 0) {
    throw new Error("BARRIER_COOLDOWN_MS must be a non-negative number.");
  }

  for (const request of [
    { type: "open", motif: "normal" },
    { type: "open", motif: "sortie" },
    { type: "open", motif: "urgence" },
    { type: "close" },
  ]) {
    commandPayloadFor(request, env);
  }

  const lastRequestByUser = new Map();

  async function handleRequest(user, body, { ipAddress = null } = {}) {
    const request = normalizeBarrierRequest(body);

    if (!request) {
      await auditService.log({
        actor: user,
        eventType: "ANOMALIE",
        action: "barrier_request",
        result: RESULT.DENIED,
        reason: "invalid_command_or_motif",
        resource: "parking/barriere",
        ipAddress,
      });

      return { status: RESULT.ANOMALIE, reason: "Invalid barrier command or motif." };
    }

    if (!user || user.role !== "ADMIN") {
      await auditService.log({
        actor: user,
        eventType: "TENTATIVE",
        action: request.type === "open" ? "barrier_open" : "barrier_close",
        result: RESULT.DENIED,
        reason: "admin_role_required",
        resource: "parking/barriere",
        ipAddress,
      });

      return { status: RESULT.DENIED, reason: "Only an authenticated ADMIN can control the barrier." };
    }

    const capacityUnknown = Object.values(state.places).some(
      (value) => value === "inconnue"
    );

    if (
      request.type === "open" &&
      request.motif === "normal" &&
      (capacityUnknown || state.occupied >= state.capacity)
    ) {
      await auditService.log({
        actor: user,
        eventType: "BARRIER",
        action: "barrier_open",
        result: RESULT.DENIED,
        reason: capacityUnknown ? "parking_capacity_unknown" : "parking_full",
        resource: "parking/barriere",
        metadata: {
          occupied: state.occupied,
          capacity: state.capacity,
          motif: request.motif,
        },
        ipAddress,
      });

      return {
        status: RESULT.DENIED,
        reason: capacityUnknown ? "Parking capacity is unknown." : "Parking is full.",
      };
    }

    const now = Date.now();
    const lastRequestAt = lastRequestByUser.get(user.id);

    if (lastRequestAt !== undefined && now - lastRequestAt < cooldownMs) {
      await auditService.log({
        actor: user,
        eventType: "BARRIER",
        action: request.type === "open" ? "barrier_open" : "barrier_close",
        result: RESULT.RATE_LIMITED,
        reason: "barrier_cooldown",
        resource: "parking/barriere",
        ipAddress,
      });

      return {
        status: RESULT.RATE_LIMITED,
        reason: "Please wait before sending another barrier command.",
      };
    }

    const command = commandPayloadFor(request, env);

    try {
      await publish("parking/barriere/commande", command);
    } catch (error) {
      if (!(error instanceof MqttUnavailableError)) throw error;

      await auditService.log({
        actor: user,
        eventType: "BARRIER",
        action: request.type === "open" ? "barrier_open" : "barrier_close",
        result: RESULT.DENIED,
        reason: "mqtt_unavailable",
        resource: "parking/barriere",
        metadata: { message: error.message },
        ipAddress,
      });

      return { status: RESULT.DENIED, reason: "MQTT broker is unavailable." };
    }

    lastRequestByUser.set(user.id, now);

    await auditService.log({
      actor: user,
      eventType: "BARRIER",
      action: request.type === "open" ? "barrier_open" : "barrier_close",
      result: RESULT.OK,
      resource: "parking/barriere",
      metadata: { command, motif: request.motif ?? null },
      ipAddress,
    });

    return { status: RESULT.OK, command, motif: request.motif ?? null };
  }

  return { handleRequest };
}
