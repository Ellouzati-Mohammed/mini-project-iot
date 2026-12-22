import { WebSocketServer } from "ws";

function snapshotMessage(state) {
  const spots = Object.entries(state.places).map(([name, value]) => ({
    id: name.replace(/^place/i, "P"),
    etat: value,
  }));

  const values = Object.values(state.places);
  const hasFreeSpot = values.includes("libre");

  return JSON.stringify({
    type: "snapshot",
    spots,
    barrier: state.barriere,
    global: state.occupied >= state.capacity
      ? "COMPLET"
      : hasFreeSpot
        ? "NON_COMPLET"
        : "INCONNU",
  });
}

function send(socket, value) {
  if (socket.readyState === 1) socket.send(JSON.stringify(value));
}

export function createWebSocketService(server, {
  state,
  authService,
  barrierService,
  recorder,
  authTimeoutMs = 5000,
}) {
  const webSocketServer = new WebSocketServer({ server, maxPayload: 4096 });

  function broadcastAudit(entry) {
    for (const socket of webSocketServer.clients) {
      if (socket.readyState === 1 && socket.user?.role === "ADMIN") {
        send(socket, { type: "audit_event", event: entry });
      }
    }
  }

  recorder.onAudit(broadcastAudit);

  function broadcastState() {
    const message = snapshotMessage(state);
    for (const socket of webSocketServer.clients) {
      if (socket.readyState === 1 && socket.user) socket.send(message);
    }
  }

  webSocketServer.on("connection", (socket, request) => {
    const url = new URL(request.url, "http://localhost");
    const queryToken = url.searchParams.get("token");
    let authTimer;

    const mobile = {
      source: "Mobile",
      objectType: "client_mobile",
      ipAddress: request.socket.remoteAddress,
    };

    socket.on("close", () => {
      clearTimeout(authTimer);
      if (!socket.user) return;
      recorder.audit({
        ...mobile,
        actor: socket.user,
        eventType: "COUPURE",
        action: "websocket_disconnect",
        result: "OK",
      });
    });

    socket.on("error", (error) => {
      console.error("WebSocket connection error:", error.message);
    });

    async function authenticate(token) {
      try {
        socket.user = authService.verifyToken(token);
      } catch {
        recorder.audit({
          ...mobile,
          eventType: "ERREUR",
          action: "websocket_authentication",
          result: "DENIED",
          reason: "invalid_token",
        });

        send(socket, {
          type: "error",
          error: {
            code: "INVALID_TOKEN",
            message: "The access token is invalid or expired.",
          },
        });

        socket.close(1008, "Authentication required");
        return false;
      }

      clearTimeout(authTimer);
      socket.send(snapshotMessage(state));

      recorder.audit({
        ...mobile,
        actor: socket.user,
        eventType: "CONNEXION",
        action: "websocket_connect",
        result: "OK",
      });

      return true;
    }

    if (queryToken) {
      void authenticate(queryToken).catch((error) => {
        console.error("WebSocket authentication failed:", error);
        socket.close(1011, "Internal server error");
      });
    } else {
      authTimer = setTimeout(
        () => socket.close(1008, "Authentication required"),
        authTimeoutMs
      );
    }

    socket.on("message", (rawMessage) => {
      void handleSocketMessage(rawMessage).catch((error) => {
        console.error("WebSocket message handling failed:", error);
        send(socket, {
          type: "error",
          error: {
            code: "INTERNAL_ERROR",
            message: "The request failed.",
          },
        });
      });
    });

    async function handleSocketMessage(rawMessage) {
      let data;

      try {
        data = JSON.parse(rawMessage.toString());
      } catch {
        send(socket, {
          type: "error",
          error: { code: "BAD_REQUEST", message: "Expected a JSON message." },
        });
        return;
      }

      if (!socket.user) {
        if (data?.type !== "auth" || typeof data.token !== "string") {
          recorder.audit({
            ...mobile,
            eventType: "ERREUR",
            action: "websocket_authentication",
            result: "DENIED",
            reason: "auth_message_required",
          });

          socket.close(1008, "Authentication must be the first message");
          return;
        }

        await authenticate(data.token);
        return;
      }

      if (data?.type !== "barrier_command") return;

      const body = {
        commande: data.commande ?? data.action ?? data.command,
        motif: data.motif ?? "normal",
      };

      const result = await barrierService.handleRequest(socket.user, body, {
        ipAddress: request.socket.remoteAddress ?? null,
      });

      send(socket, {
        type: "command_result",
        status: result.status,
        reason: result.reason,
        command: result.command,
        motif: result.motif,
      });
    }
  });

  return {
    broadcastState,
    close() {
      for (const socket of webSocketServer.clients) socket.terminate();
      webSocketServer.close();
    },
  };
}
