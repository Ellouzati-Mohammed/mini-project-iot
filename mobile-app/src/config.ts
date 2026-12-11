/**
 * Adresse du serveur Fog (Node.js : pont MQTT <-> WebSocket).
 *
 * Priorité :
 *   1. EXPO_PUBLIC_FOG_WS_URL   (ex. ws://192.168.1.60:3000)
 *   2. EXPO_PUBLIC_FOG_API_URL  (ancienne variable du TP : http://... -> ws://...)
 */
function resolveWsUrl(): string | null {
  const ws = process.env.EXPO_PUBLIC_FOG_WS_URL?.trim();
  if (ws) return ws.replace(/\/$/, '');

  const http = process.env.EXPO_PUBLIC_FOG_API_URL?.trim();
  if (http) return http.replace(/\/$/, '').replace(/^http/i, 'ws');

  return null;
}

export const FOG_WS_URL = resolveWsUrl();

/** Délai max. d'attente de la confirmation « barrière ouverte » après une commande. */
export const COMMAND_TIMEOUT_MS = 6000;
export const MAX_EVENTS = 8;
