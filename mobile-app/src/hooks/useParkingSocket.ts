import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { COMMAND_TIMEOUT_MS, FOG_WS_URL, MAX_EVENTS } from '../config';
import type {
  ActivityEvent,
  BarrierState,
  CommandState,
  ConnectionStatus,
  GlobalState,
  ParkingSpot,
} from '../data/parkingData';
import { COMMAND_OPEN_BARRIER, FogMessage, parseFogMessage } from '../lib/protocol';

type State = {
  spots: ParkingSpot[];
  barrier: BarrierState;
  serverGlobal: GlobalState | null;
  lastUpdate: Date | null;
  events: ActivityEvent[];
  command: CommandState;
  seq: number;
};

type Action =
  | { type: 'message'; message: FogMessage; at: Date }
  | { type: 'command'; command: CommandState };

const initialState: State = {
  spots: [],
  barrier: 'Inconnue',
  serverGlobal: null,
  lastUpdate: null,
  events: [],
  command: 'idle',
  seq: 0,
};

function pushEvent(state: State, at: Date, text: string, tone: ActivityEvent['tone']): State {
  const seq = state.seq + 1;
  const events = [{ key: String(seq), time: at, text, tone }, ...state.events].slice(0, MAX_EVENTS);
  return { ...state, seq, events };
}

function reducer(state: State, action: Action): State {
  if (action.type === 'command') return { ...state, command: action.command };

  const { message, at } = action;
  switch (message.type) {
    case 'snapshot': {
        const nextBarrier = message.barrier ?? state.barrier;

        return {
          ...state,
          spots: message.spots,
          barrier: nextBarrier,
          serverGlobal: message.global ?? state.serverGlobal,
          lastUpdate: at,

          // Arrêter le chargement lorsque le Fog confirme l'état de la barrière
          command:
            (nextBarrier === 'Ouverte' || nextBarrier === 'Fermée') &&
            state.command === 'pending'
              ? 'idle'
              : state.command,
        };
      }

    case 'spot': {
      const { spot } = message;
      const previous = state.spots.find((s) => s.id === spot.id);
      const exists = previous !== undefined;
      const spots = exists
        ? state.spots.map((s) => (s.id === spot.id ? spot : s))
        : [...state.spots, spot].sort((a, b) => a.id.localeCompare(b.id, undefined, { numeric: true }));
      let next: State = { ...state, spots, lastUpdate: at };
      if (previous?.state !== spot.state) {
        const label = spot.state === 'Libre' ? 'libre' : spot.state === 'Occupée' ? 'occupée' : 'hors ligne';
        next = pushEvent(next, at, `Place ${spot.id} ${label}`, spot.state === 'Libre' ? 'good' : 'bad');
      }
      return next;
    }

    case 'barrier': {
      let next: State = { ...state, barrier: message.barrier, lastUpdate: at };
      if (message.barrier !== state.barrier) {
        next = pushEvent(
          next,
          at,
          message.barrier === 'Ouverte' ? 'Barrière ouverte' : 'Barrière fermée',
          message.barrier === 'Ouverte' ? 'good' : 'neutral',
        );
      }
      if (
        (message.barrier === 'Ouverte' || message.barrier === 'Fermée') &&
        state.command === 'pending'
      ) {
        next.command = 'idle';
      }
      return next;
    }

    case 'global': {
      let next: State = { ...state, serverGlobal: message.global, lastUpdate: at };
      if (message.global !== state.serverGlobal && message.global !== 'Inconnu') {
        next = pushEvent(
          next,
          at,
          message.global === 'Complet' ? 'Parking complet' : 'Des places sont disponibles',
          message.global === 'Complet' ? 'bad' : 'good',
        );
      }
      return next;
    }
  }
}

export function useParkingSocket() {
  const [state, dispatch] = useReducer(reducer, initialState);
  const [status, setStatus] = useState<ConnectionStatus>(FOG_WS_URL ? 'connecting' : 'closed');

  const socketRef = useRef<WebSocket | null>(null);
  const commandRef = useRef<CommandState>('idle');
  const reconnectRef = useRef<() => void>(() => {});

  useEffect(() => {
  commandRef.current = state.command;
}, [state.command]);

  useEffect(() => {
    if (!FOG_WS_URL) return;
    const url = FOG_WS_URL;
    let disposed = false;
    let attempts = 0;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;

    const clearRetry = () => {
      if (retryTimer) clearTimeout(retryTimer);
      retryTimer = null;
    };

    function connect() {
      if (disposed) return;
      clearRetry();
      setStatus('connecting');

      const ws = new WebSocket(url);
      socketRef.current = ws;

      ws.onopen = () => {
        if (socketRef.current !== ws) return;
        attempts = 0;
        setStatus('open');
        if (commandRef.current === 'failed') dispatch({ type: 'command', command: 'idle' });
      };

      ws.onmessage = (event) => {
        if (socketRef.current !== ws) return;
        const message = parseFogMessage(String(event.data));
        if (message) dispatch({ type: 'message', message, at: new Date() });
      };

      // onerror est toujours suivi de onclose : on ne traite la coupure qu'une fois.
      ws.onerror = () => {};
      ws.onerror = (error) => {
  console.error('[FOG WS] Erreur WebSocket:', error);
};

ws.onclose = (event) => {
  console.log('[FOG WS] Connexion fermée:', {
    code: event.code,
    reason: event.reason,
    wasClean: event.wasClean,
  });

  if (socketRef.current !== ws) return;
  socketRef.current = null;
  setStatus('closed');

  if (commandRef.current === 'pending') {
    dispatch({ type: 'command', command: 'failed' });
  }

  if (disposed) return;

  const delay = Math.min(1000 * 2 ** attempts, 10000);
  attempts += 1;
  retryTimer = setTimeout(connect, delay);
};
    }

    reconnectRef.current = () => {
      clearRetry();
      attempts = 0;
      const ws = socketRef.current;
      socketRef.current = null;
      ws?.close();
      connect();
    };

    connect();
    return () => {
      disposed = true;
      clearRetry();
      const ws = socketRef.current;
      socketRef.current = null;
      ws?.close();
    };
  }, []);

  const reconnect = useCallback(() => reconnectRef.current(), []);

 const openBarrier = useCallback(() => {
  const ws = socketRef.current;

  if (!ws || ws.readyState !== WebSocket.OPEN) {
    dispatch({ type: 'command', command: 'failed' });
    return false;
  }

  ws.send(COMMAND_OPEN_BARRIER);
  dispatch({ type: 'command', command: 'pending' });

  return true;
}, []);
const closeBarrier = useCallback(() => {
  const ws = socketRef.current;

  if (!ws || ws.readyState !== WebSocket.OPEN) {
    dispatch({ type: 'command', command: 'failed' });
    return false;
  }

  ws.send(JSON.stringify({
    type: 'barrier_command',
    action: 'close',
  }));

  dispatch({ type: 'command', command: 'pending' });

  return true;
}, []);

  const freeCount = state.spots.filter((s) => s.state === 'Libre').length;
  const global: GlobalState =
    state.serverGlobal ?? (state.spots.length === 0 ? 'Inconnu' : freeCount === 0 ? 'Complet' : 'Non complet');

  return {
    url: FOG_WS_URL,
    status,
    spots: state.spots,
    barrier: state.barrier,
    global,
    lastUpdate: state.lastUpdate,
    events: state.events,
    command: state.command,
    openBarrier,
    closeBarrier,
    reconnect,
  };
}
