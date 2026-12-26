
import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { COMMAND_TIMEOUT_MS, FOG_WS_URL, MAX_EVENTS } from '../config';
import { getToken } from '../services/tokenStorage';
import type {
  ActivityEvent,
  BarrierState,
  CommandState,
  ConnectionStatus,
  GlobalState,
  ParkingSpot,
} from '../data/parkingData';
import { FogMessage, parseFogMessage } from '../lib/protocol';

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

function pushEvent(
  state: State,
  at: Date,
  text: string,
  tone: ActivityEvent['tone'],
): State {
  const seq = state.seq + 1;

  const events = [
    { key: String(seq), time: at, text, tone },
    ...state.events,
  ].slice(0, MAX_EVENTS);

  return { ...state, seq, events };
}

function reducer(state: State, action: Action): State {
  if (action.type === 'command') {
    return { ...state, command: action.command };
  }

  const { message, at } = action;

  switch (message.type) {
    case 'snapshot': {
      // Le Fog n'envoie que des snapshots : on les compare à l'état précédent
      // pour alimenter l'activité récente (sauf au tout premier).
      let next: State = state;

      if (state.lastUpdate !== null) {
        for (const spot of message.spots) {
          next = reducer(next, { type: 'message', message: { type: 'spot', spot }, at });
        }
        if (message.barrier && message.barrier !== 'Inconnue') {
          next = reducer(next, { type: 'message', message: { type: 'barrier', barrier: message.barrier }, at });
        }
        if (message.global) {
          next = reducer(next, { type: 'message', message: { type: 'global', global: message.global }, at });
        }
      }

      return {
        ...next,
        spots: message.spots,
        barrier: message.barrier ?? state.barrier,
        serverGlobal: message.global ?? state.serverGlobal,
        lastUpdate: at,
      };
    }

    case 'spot': {
      const { spot } = message;
      const previous = state.spots.find((s) => s.id === spot.id);

      const spots = previous
        ? state.spots.map((s) => (s.id === spot.id ? spot : s))
        : [...state.spots, spot].sort((a, b) =>
            a.id.localeCompare(b.id, undefined, { numeric: true }),
          );

      let next: State = { ...state, spots, lastUpdate: at };

      if (previous?.state !== spot.state) {
        const label =
          spot.state === 'Libre'
            ? 'libre'
            : spot.state === 'Occupée'
              ? 'occupée'
              : 'hors ligne';

        next = pushEvent(
          next,
          at,
          `Place ${spot.id} ${label}`,
          spot.state === 'Libre' ? 'good' : 'bad',
        );
      }

      return next;
    }

    case 'barrier': {
      let next: State = {
        ...state,
        barrier: message.barrier,
        lastUpdate: at,
      };

      if (message.barrier !== state.barrier) {
        next = pushEvent(
          next,
          at,
          message.barrier === 'Ouverte'
            ? 'Barrière ouverte'
            : 'Barrière fermée',
          message.barrier === 'Ouverte' ? 'good' : 'neutral',
        );
      }

      return next;
    }

    case 'global': {
      let next: State = {
        ...state,
        serverGlobal: message.global,
        lastUpdate: at,
      };

      if (
        message.global !== state.serverGlobal &&
        message.global !== 'Inconnu'
      ) {
        next = pushEvent(
          next,
          at,
          message.global === 'Complet'
            ? 'Parking complet'
            : 'Des places sont disponibles',
          message.global === 'Complet' ? 'bad' : 'good',
        );
      }

      return next;
    }
  }
}

export function useParkingSocket() {
  const [state, dispatch] = useReducer(reducer, initialState);

  const [status, setStatus] = useState<ConnectionStatus>(
    FOG_WS_URL ? 'connecting' : 'closed',
  );

  const socketRef = useRef<WebSocket | null>(null);
  const commandRef = useRef<CommandState>('idle');
  // État attendu de la barrière et dernier état reçu.
  const targetRef = useRef<BarrierState | null>(null);
  const barrierRef = useRef<BarrierState>('Inconnue');
  const commandTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reconnectRef = useRef<() => void>(() => {});

  // Synchroniser l'état de la commande
  useEffect(() => {
    commandRef.current = state.command;
  }, [state.command]);

  // Arrêter le timer
  const clearCommandTimeout = useCallback(() => {
    if (commandTimerRef.current) {
      clearTimeout(commandTimerRef.current);
      commandTimerRef.current = null;
    }
  }, []);

  // Échec si la barrière ne confirme pas à temps
  const startCommandTimeout = useCallback(() => {
    clearCommandTimeout();

    commandTimerRef.current = setTimeout(() => {
      console.warn('[FOG WS] TIMEOUT: la barrière n\'a pas confirmé.');
      targetRef.current = null;

      commandTimerRef.current = null;
      dispatch({ type: 'command', command: 'failed' });
    }, COMMAND_TIMEOUT_MS);
  }, [clearCommandTimeout]);

  // Connexion WebSocket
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

    async function connect() {
      if (disposed) return;

      clearRetry();
      setStatus('connecting');

      const token = await getToken();

      if (disposed) return;

      if (!token) {
        console.error('[FOG WS] Aucun token JWT disponible.');
        setStatus('closed');
        return;
      }

      const ws = new WebSocket(url);
      socketRef.current = ws;

      ws.onopen = () => {
        if (socketRef.current !== ws) return;

        console.log('[FOG WS] Connecté. Authentification en cours...');

        ws.send(
          JSON.stringify({
            type: 'auth',
            token,
          }),
        );
      };

      ws.onmessage = (event) => {
        if (socketRef.current !== ws) return;

        const raw = String(event.data);

        console.log('[FOG WS] Message reçu:', raw);

        try {
          const data = JSON.parse(raw);

          if (data.type === 'snapshot') {
            console.log('[FOG WS] Authentification réussie.');
            attempts = 0;
            setStatus('open');
          }

          if (data.type === 'command_result') {
            console.log('[FOG WS] COMMAND RESULT:', data);

            // OK = commande transmise au broker ; on attend encore la barrière.
            if (data.status !== 'OK') {
              clearCommandTimeout();
              targetRef.current = null;
              dispatch({ type: 'command', command: 'failed' });
            } else if (barrierRef.current === targetRef.current) {
              clearCommandTimeout();
              targetRef.current = null;
              dispatch({ type: 'command', command: 'idle' });
            }
          }
        } catch (error) {
          console.error('[FOG WS] JSON invalide:', error);
        }

        const message = parseFogMessage(raw);

        const received =
          message?.type === 'snapshot' || message?.type === 'barrier' ? message.barrier : null;

        if (received) {
          barrierRef.current = received;

          if (received === targetRef.current) {
            clearCommandTimeout();
            targetRef.current = null;
            dispatch({ type: 'command', command: 'idle' });
          }
        }

        if (message) {
          dispatch({
            type: 'message',
            message,
            at: new Date(),
          });
        }
      };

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

        clearCommandTimeout();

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
      clearCommandTimeout();

      const ws = socketRef.current;
      socketRef.current = null;
      ws?.close();
    };
  }, [clearCommandTimeout]);

  const reconnect = useCallback(() => {
    reconnectRef.current();
  }, []);

  // Ouvrir la barrière
  const openBarrier = useCallback((motif: 'normal' | 'sortie' | 'urgence' = 'normal') => {
    const ws = socketRef.current;

    console.log('[COMMAND] OPEN BARRIER');

    if (!ws || ws.readyState !== WebSocket.OPEN) {
      console.error('[COMMAND] WebSocket indisponible.');
      dispatch({ type: 'command', command: 'failed' });
      return false;
    }

    const payload = {
      type: 'barrier_command',
      commande: 'ouvrir',
      motif,
    };

    console.log('[COMMAND] Sending:', JSON.stringify(payload));

    try {
      ws.send(JSON.stringify(payload));
      targetRef.current = 'Ouverte';

      dispatch({ type: 'command', command: 'pending' });
      startCommandTimeout();

      return true;
    } catch (error) {
      console.error('[COMMAND] Erreur ouverture:', error);
      clearCommandTimeout();
      dispatch({ type: 'command', command: 'failed' });
      return false;
    }
  }, [startCommandTimeout, clearCommandTimeout]);

  // Fermer la barrière
  const closeBarrier = useCallback(() => {
    const ws = socketRef.current;

    console.log('[COMMAND] CLOSE BARRIER');

    if (!ws || ws.readyState !== WebSocket.OPEN) {
      console.error('[COMMAND] WebSocket indisponible.');
      dispatch({ type: 'command', command: 'failed' });
      return false;
    }

    const payload = {
      type: 'barrier_command',
      commande: 'fermer',
    };

    console.log('[COMMAND] Sending:', JSON.stringify(payload));

    try {
      ws.send(JSON.stringify(payload));
      targetRef.current = 'Fermée';

      dispatch({ type: 'command', command: 'pending' });
      startCommandTimeout();

      return true;
    } catch (error) {
      console.error('[COMMAND] Erreur fermeture:', error);
      clearCommandTimeout();
      dispatch({ type: 'command', command: 'failed' });
      return false;
    }
  }, [startCommandTimeout, clearCommandTimeout]);

  const freeCount = state.spots.filter(
    (spot) => spot.state === 'Libre',
  ).length;

  const global: GlobalState =
    state.serverGlobal ??
    (state.spots.length === 0
      ? 'Inconnu'
      : freeCount === 0
        ? 'Complet'
        : 'Non complet');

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
