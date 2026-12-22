/**
 * The only place that knows the Cloud data format.
 *   audit()       -> POST /api/audit  (CONNEXION, COUPURE, TENTATIVE, ERREUR)
 *   stateChange() -> POST /api/iot    (places and barrier history)
 */
const DEVICES = {
  "parking/place1": { source: "PC1", object_type: "capteur" },
  "parking/place2": { source: "PC1", object_type: "capteur" },
  "parking/status/pc1": { source: "PC1", object_type: "capteur" },
  "parking/barriere/etat": { source: "PC2", object_type: "actionneur" },
  "parking/status/pc2": { source: "PC2", object_type: "actionneur" },
};

export function createRecorder({ cloud, state }) {
  const listeners = new Set();
  let sequence = 0;

  function audit({
    eventType,
    action,
    result,
    reason,
    resource,
    actor,
    ipAddress,
    source,
    objectType,
    metadata,
  }) {
    const device = DEVICES[resource];
    const record = {
      fog_event_id: Date.now() * 1000 + (sequence++ % 1000),
      event_type: eventType,
      action,
      result,
      reason,
      resource,
      actor_id: actor?.id,
      actor_username: actor?.username,
      ip_address: ipAddress,
      metadata: {
        source: source ?? device?.source ?? "Fog",
        object_type: objectType ?? device?.object_type ?? "serveur_fog",
        ...metadata,
      },
      created_at: new Date().toISOString(),
    };

    // Leave out empty fields so the Cloud schema defaults apply.
    for (const [key, value] of Object.entries(record)) {
      if (value === undefined || value === null) delete record[key];
    }

    cloud.send("/audit", record);
    for (const listener of listeners) listener({ id: record.fog_event_id, ...record });
  }

  function stateChange(topic, value) {
    if (topic.startsWith("parking/status/")) {
      // The Fog's own connection is audited by the MQTT service.
      if (topic === "parking/status/fog") return;
      const online = value === "online";
      audit({
        eventType: online ? "CONNEXION" : "COUPURE",
        action: online ? "device_online" : "device_offline",
        result: online ? "OK" : "ANOMALIE",
        reason: online ? undefined : "mqtt_offline_status",
        resource: topic,
      });
      return;
    }

    const barrier = topic === "parking/barriere/etat";
    cloud.send("/iot", {
      source: DEVICES[topic].source,
      event_type: barrier ? "BARRIER_STATE" : "PLACE_STATE",
      entity: barrier ? "barriere" : topic.slice("parking/".length),
      value,
      global_occupancy: Math.round((state.occupied / state.capacity) * 100),
      metadata: { topic },
      timestamp: new Date().toISOString(),
    });
  }

  return {
    audit,
    stateChange,
    onAudit(listener) {
      listeners.add(listener);
    },
  };
}
