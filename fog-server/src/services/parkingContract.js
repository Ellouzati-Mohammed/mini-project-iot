export const PARKING_VALUES = new Map([
  ["parking/place1", new Set(["occupee", "libre"])],
  ["parking/place2", new Set(["occupee", "libre"])],
  ["parking/barriere/etat", new Set(["ouvert", "ferme"])],
  ["parking/status/pc1", new Set(["online", "offline"])],
  ["parking/status/pc2", new Set(["online", "offline"])],
  ["parking/status/fog", new Set(["online", "offline"])],
]);

export const PLACE_TOPICS = new Set(["parking/place1", "parking/place2"]);
