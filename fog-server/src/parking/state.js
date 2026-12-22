import { PARKING_VALUES } from "./contract.js";

export function createParkingState({ capacity = 2 } = {}) {
  if (!Number.isInteger(capacity) || capacity < 1 || capacity > 2) {
    throw new Error("PARKING_CAPACITY must be an integer from 1 to 2.");
  }

  const state = {
    places: { place1: "inconnue", place2: "inconnue" },
    barriere: "inconnue",
    status: { pc1: "inconnue", pc2: "inconnue", fog: "online" },
    capacity,
    occupied: 0,
    update(topic, value) {
      if (!PARKING_VALUES.get(topic)?.has(value)) {
        throw new Error(`Refusing invalid parking state value for ${topic}.`);
      }

      const before = JSON.stringify([state.places, state.barriere, state.status]);

      if (topic === "parking/place1" || topic === "parking/place2") {
        state.places[topic.endsWith("place1") ? "place1" : "place2"] = value;
        state.occupied = Object.values(state.places).filter((place) => place === "occupee").length;
      } else if (topic === "parking/barriere/etat") {
        state.barriere = value;
      } else if (topic.startsWith("parking/status/")) {
        state.status[topic.slice("parking/status/".length)] = value;
      } else {
        throw new Error(`Refusing unknown parking topic ${topic}.`);
      }

      return before !== JSON.stringify([state.places, state.barriere, state.status]);
    },
  };

  return state;
}