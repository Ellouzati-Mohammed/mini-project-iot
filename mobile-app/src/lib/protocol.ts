import type { BarrierState, GlobalState, ParkingSpot, SpotState } from '../data/parkingData';

/**
 * Contrat WebSocket avec le serveur Fog (JSON, un message par trame).
 *
 * Fog -> mobile
 *   { "type": "snapshot", "spots": [{ "id": "P1", "etat": "LIBRE", "distance": 120 }],
 *     "barrier": "FERMEE", "global": "NON_COMPLET" }          // envoyé à la connexion
 *   { "type": "spot",    "id": "P1", "etat": "OCCUPEE", "distance": 12 }
 *   { "type": "barrier", "etat": "OUVERTE" }
 *   { "type": "global",  "etat": "COMPLET" }
 *
 * Mobile -> Fog
 *   { "type": "barrier_command", "action": "open" }
 *
 * Les valeurs sont tolérantes (LIBRE/FREE, OUVERTE/OPEN, accents, casse…).
 */
export const COMMAND_OPEN_BARRIER = JSON.stringify({ type: 'barrier_command', action: 'open' });

export type FogMessage =
  | { type: 'snapshot'; spots: ParkingSpot[]; barrier: BarrierState | null; global: GlobalState | null }
  | { type: 'spot'; spot: ParkingSpot }
  | { type: 'barrier'; barrier: BarrierState }
  | { type: 'global'; global: GlobalState };

function norm(value: unknown): string {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .trim()
    .toUpperCase()
    .replace(/[\s-]+/g, '_');
}

export function parseSpotState(value: unknown): SpotState {
  switch (norm(value)) {
    case 'LIBRE':
    case 'FREE':
    case 'AVAILABLE':
      return 'Libre';
    case 'OCCUPEE':
    case 'OCCUPE':
    case 'OCCUPIED':
    case 'BUSY':
      return 'Occupée';
    default:
      return 'Hors ligne';
  }
}

export function parseBarrierState(value: unknown): BarrierState {
  switch (norm(value)) {
    case 'OUVERTE':
    case 'OUVERT':
    case 'OPEN':
    case 'OPENED':
      return 'Ouverte';
    case 'FERMEE':
    case 'FERME':
    case 'CLOSED':
    case 'CLOSE':
      return 'Fermée';
    default:
      return 'Inconnue';
  }
}

export function parseGlobalState(value: unknown): GlobalState {
  switch (norm(value)) {
    case 'COMPLET':
    case 'FULL':
      return 'Complet';
    case 'NON_COMPLET':
    case 'NOT_FULL':
    case 'AVAILABLE':
      return 'Non complet';
    default:
      return 'Inconnu';
  }
}

function stateOf(item: unknown): unknown {
  const o = item as Record<string, unknown>;
  return o.etat ?? o.state ?? o.status;
}

function parseSpot(item: unknown): ParkingSpot | null {
  if (!item || typeof item !== 'object') return null;
  const o = item as Record<string, unknown>;
  if (typeof o.id !== 'string' && typeof o.id !== 'number') return null;
  const d = o.distance;
  return {
    id: String(o.id),
    state: parseSpotState(stateOf(o)),
    distance: typeof d === 'number' ? `${Math.round(d)} cm` : typeof d === 'string' && d ? d : '—',
  };
}

function optionalState<T>(value: unknown, parse: (v: unknown) => T): T | null {
  if (value == null) return null;
  const inner =
    typeof value === 'object' ? ((value as Record<string, unknown>).etat ?? (value as Record<string, unknown>).state) : value;
  return parse(inner);
}

export function parseFogMessage(raw: string): FogMessage | null {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }

  // Compatibilité avec l'ancienne réponse REST (tableau de places).
  if (Array.isArray(data)) {
    const spots = data.map(parseSpot).filter((s): s is ParkingSpot => s !== null);
    if (spots.length !== data.length) return null; // tableau douteux : on ne remplace pas l'état
    return { type: 'snapshot', spots, barrier: null, global: null };
  }
  if (!data || typeof data !== 'object') return null;
  const msg = data as Record<string, unknown>;

  switch (msg.type) {
    case 'snapshot': {
      if (!Array.isArray(msg.spots)) return null;
      return {
        type: 'snapshot',
        spots: msg.spots.map(parseSpot).filter((s): s is ParkingSpot => s !== null),
        barrier: optionalState(msg.barrier, parseBarrierState),
        global: optionalState(msg.global, parseGlobalState),
      };
    }
    case 'spot': {
      const spot = parseSpot(msg.spot ?? msg);
      return spot ? { type: 'spot', spot } : null;
    }
    case 'barrier':
      return { type: 'barrier', barrier: parseBarrierState(stateOf(msg)) };
    case 'global':
      return { type: 'global', global: parseGlobalState(stateOf(msg)) };
    default:
      return null;
  }
}
