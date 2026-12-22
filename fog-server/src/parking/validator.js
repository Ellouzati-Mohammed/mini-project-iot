import { PARKING_VALUES, PLACE_TOPICS } from "./contract.js";

const MAX_PAYLOAD_BYTES = 32;

export function validateParkingMessage(topic, payload) {
  if (payload.length === 0 || payload.length > MAX_PAYLOAD_BYTES) {
    return { valid: false, reason: "empty_or_oversized_payload" };
  }

  const value = payload.toString("utf8");
  const allowedValues = PARKING_VALUES.get(topic);
  if (!allowedValues) return { valid: false, reason: "unknown_topic" };
  if (!allowedValues.has(value)) return { valid: false, reason: "invalid_payload" };
  return { valid: true, value };
}

export function createParkingValidator({
  state,
  debounceMs = 300,
  onAnomaly = () => {},
  onChange = () => {},
}) {
  if (!Number.isFinite(debounceMs) || debounceMs < 0) {
    throw new Error("DEBOUNCE_MS must be a non-negative number.");
  }

  const pending = new Map();
  const flipReported = new Set();
  const settleTimers = new Map();

  function clearPending(topic, resetFlip = true) {
    const item = pending.get(topic);
    if (item) clearTimeout(item.timer);
    pending.delete(topic);
    if (resetFlip) {
      flipReported.delete(topic);
      clearTimeout(settleTimers.get(topic));
      settleTimers.delete(topic);
    }
  }

  // Notify only when the value really changes (retained messages repeat).
  function commit(topic, value) {
    if (state.update(topic, value)) onChange(topic, value);
  }

  function reportFlip(topic, currentValue, pendingValue, nextValue) {
    if (flipReported.has(topic)) return;
    flipReported.add(topic);
    onAnomaly({
      eventType: "ERREUR",
      action: "sensor_debounce",
      result: "ANOMALIE",
      resource: topic,
      reason: "rapid_state_flips",
      metadata: { current: currentValue, pending: pendingValue, next: nextValue },
    });
  }

  return {
    process(topic, payload) {
      const validated = validateParkingMessage(topic, payload);
      if (!validated.valid) return validated;

      const { value } = validated;
      if (!PLACE_TOPICS.has(topic)) {
        commit(topic, value);
        return { valid: true, value, committed: true };
      }

      const placeKey = topic.endsWith("place1") ? "place1" : "place2";
      const currentValue = state.places[placeKey];
      const currentPending = pending.get(topic);

      if (currentPending && currentPending.value !== value) {
        reportFlip(topic, currentValue, currentPending.value, value);
      }

      if (currentValue === "inconnue") {
        clearPending(topic);
        commit(topic, value);
        return { valid: true, value, committed: true };
      }

      if (currentValue === value) {
        if (currentPending) {
          clearPending(topic, false);
          if (!settleTimers.has(topic)) {
            settleTimers.set(topic, setTimeout(() => {
              flipReported.delete(topic);
              settleTimers.delete(topic);
            }, debounceMs));
          }
        } else if (flipReported.has(topic) && !settleTimers.has(topic)) {
          settleTimers.set(topic, setTimeout(() => {
            flipReported.delete(topic);
            settleTimers.delete(topic);
          }, debounceMs));
        }
        return { valid: true, value, committed: false };
      }

      if (currentPending?.value === value) {
        return { valid: true, value, committed: false, pending: true };
      }

      if (currentPending) clearTimeout(currentPending.timer);
      const item = {
        value,
        timer: setTimeout(() => {
          if (pending.get(topic) !== item) return;
          pending.delete(topic);
          flipReported.delete(topic);
          clearTimeout(settleTimers.get(topic));
          settleTimers.delete(topic);
          commit(topic, item.value);
        }, debounceMs),
      };
      pending.set(topic, item);
      return { valid: true, value, committed: false, pending: true };
    },

    close() {
      for (const topic of pending.keys()) clearPending(topic);
      for (const timer of settleTimers.values()) clearTimeout(timer);
      settleTimers.clear();
    },
  };
}
