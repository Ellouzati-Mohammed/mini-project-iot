import { WebSocketServer } from "ws";
import { parkingState } from "./parkingState.js";

let wss;

function snapshotMessage(state) {
  const spots = Object.entries(state.places).map(([name, value]) => ({
    id: name.replace(/^place/i, "P"),
    etat: value
  }));
  const normalizedStates = Object.values(state.places).map((value) =>
    String(value).normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toUpperCase()
  );
  const allOccupied = normalizedStates.length > 0 && normalizedStates.every((value) =>
    ["OCCUPEE", "OCCUPE", "OCCUPIED", "BUSY"].includes(value)
  );
  const hasFreeSpot = normalizedStates.some((value) => ["LIBRE", "FREE", "AVAILABLE"].includes(value));

  return JSON.stringify({
    type: "snapshot",
    spots,
    barrier: state.barriere,
    global: allOccupied ? "COMPLET" : hasFreeSpot ? "NON_COMPLET" : "INCONNU"
  });
}

export function initWebSocket(server, onCommand) {
  wss = new WebSocketServer({ server });

  wss.on("connection", (socket) => {
    console.log("Application mobile connectée");
    socket.send(snapshotMessage(parkingState));

    socket.on("message", (message) => {
      try {
        const data = JSON.parse(message.toString());

        if (data.type === "barrier_command") {
          const action = data.action ?? data.command;
          const command = action === "open" || action === "ouvrir"
            ? "ouvrir"
            : action === "close" || action === "fermer"
              ? "fermer"
              : null;

          if (command) onCommand(command);
        }
      } catch (error) {
        console.error("Message WebSocket invalide");
      }
    });
  });
}

export function broadcastState(state) {
  if (!wss) return;

  const message = snapshotMessage(state);

  wss.clients.forEach((client) => {
    if (client.readyState === 1) {
      client.send(message);
    }
  });
}