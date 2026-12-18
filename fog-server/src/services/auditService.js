export function createAuditService(repository) {
  let eventHandler = () => {};

  return {
    setEventHandler(handler) {
      eventHandler = handler;
    },

    log({
      actor = null,
      eventType,
      action,
      result,
      reason = null,
      resource = null,
      metadata = null,
      ipAddress = null,
    }) {
      const entry = repository.create({
        actorId: actor?.id ?? null,
        actorUsername: actor?.username ?? null,
        eventType,
        action,
        result,
        reason,
        resource,
        metadata,
        ipAddress,
      });
      eventHandler(entry);
      return entry;
    },

    list(query) {
      return repository.list(query);
    },
  };
}
