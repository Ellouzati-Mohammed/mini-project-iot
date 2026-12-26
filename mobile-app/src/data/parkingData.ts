export type SpotState = 'Libre' | 'Occupée' | 'Hors ligne';
export type BarrierState = 'Ouverte' | 'Fermée' | 'Inconnue';
export type GlobalState = 'Complet' | 'Non complet' | 'Inconnu';
export type ConnectionStatus = 'connecting' | 'open' | 'closed';
export type CommandState = 'idle' | 'pending' | 'failed';

export type ParkingSpot = {
  id: string;
  state: SpotState;
  distance: string;
};

export type ActivityEvent = {
  key: string;
  time: Date;
  text: string;
  tone: 'good' | 'bad' | 'neutral';
};
