import { WebSocketServer } from "ws";

let wss;

export function initWebSocket(server, onCommand) {
  wss = new WebSocketServer({ server });

  wss.on("connection", (socket) => {
    console.log("Application mobile connectée");

    socket.on("message", (message) => {
      try {
        const data = JSON.parse(message.toString());

        if (data.type === "barrier_command") {
          onCommand(data.command);
        }
      } catch (error) {
        console.error("Message WebSocket invalide");
      }
    });
  });
}

export function broadcastState(state) {
  if (!wss) return;

  const message = JSON.stringify({
    type: "parking_update",
    data: state
  });

  wss.clients.forEach((client) => {
    if (client.readyState === 1) {
      client.send(message);
    }
  });
}