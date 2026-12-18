const PAYLOAD_PATTERN = /^[A-Za-z0-9_-]{1,32}$/;

export function normalizeBarrierRequest(body = {}) {
  const command = body.commande ?? body.action;
  if (command === "fermer" || command === "close") {
    return { type: "close" };
  }

  const motif = body.motif ?? "normal";
  if (
    (command === "ouvrir" || command === "open" || command == null) &&
    ["normal", "sortie", "urgence"].includes(motif)
  ) {
    return { type: "open", motif };
  }
  return null;
}

export function commandPayloadFor(request, env = process.env) {
  const payloads = {
    normal: "ouvrir",
    sortie: env.EXIT_COMMAND_PAYLOAD ?? "sortie",
    urgence: env.EMERGENCY_COMMAND_PAYLOAD ?? "urgence",
  };
  const payload = request.type === "close" ? "fermer" : payloads[request.motif];

  if (typeof payload !== "string" || !PAYLOAD_PATTERN.test(payload)) {
    throw new Error("Barrier command payloads must be 1-32 letters, numbers, underscores, or hyphens.");
  }
  return payload;
}
