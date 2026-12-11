// Serveur Fog SIMULÉ : parle le même protocole WebSocket que le vrai pont MQTT <-> WS.
// Usage :  cd fog-mock && npm install && npm start      (port 3000, ou PORT=...)
// Au clavier :  1 / 2 = bascule la place 1 / 2   ·   o = ouvre la barrière   ·   q = quitter
const { WebSocketServer, WebSocket } = require('ws');

const PORT = Number(process.env.PORT || 3000);
const AUTO = process.env.AUTO !== '0'; // AUTO=0 : pas de changements aléatoires

const spots = [
  { id: 'P1', etat: 'LIBRE', distance: 118 },
  { id: 'P2', etat: 'OCCUPEE', distance: 14 },
];
let barrier = 'FERMEE';
let closeTimer = null;

const freeCount = () => spots.filter((s) => s.etat === 'LIBRE').length;
const globalState = () => (freeCount() === 0 ? 'COMPLET' : 'NON_COMPLET');

const wss = new WebSocketServer({ port: PORT });
const broadcast = (msg) => {
  const data = JSON.stringify(msg);
  wss.clients.forEach((c) => c.readyState === WebSocket.OPEN && c.send(data));
};
const log = (...a) => console.log(new Date().toLocaleTimeString('fr-FR'), ...a);

function toggleSpot(i) {
  const s = spots[i];
  s.etat = s.etat === 'LIBRE' ? 'OCCUPEE' : 'LIBRE';
  s.distance = s.etat === 'LIBRE' ? 100 + Math.round(Math.random() * 40) : 8 + Math.round(Math.random() * 15);
  log(`capteur ${s.id} -> ${s.etat}`);
  broadcast({ type: 'spot', ...s });
  broadcast({ type: 'global', etat: globalState() });
}

function openBarrier() {
  log('commande reçue : ouverture barrière');
  setTimeout(() => {
    barrier = 'OUVERTE';
    broadcast({ type: 'barrier', etat: barrier });
    clearTimeout(closeTimer);
    closeTimer = setTimeout(() => {
      barrier = 'FERMEE';
      broadcast({ type: 'barrier', etat: barrier });
      log('barrière refermée');
    }, 5000);
  }, 500); // latence simulée MQTT + servo
}

wss.on('connection', (ws) => {
  log('client mobile connecté');
  ws.send(JSON.stringify({ type: 'snapshot', spots, barrier, global: globalState() }));
  ws.on('message', (raw) => {
    try {
      const msg = JSON.parse(String(raw));
      if (msg.type === 'barrier_command' && msg.action === 'open') openBarrier();
    } catch {}
  });
  ws.on('close', () => log('client déconnecté'));
});

if (AUTO) {
  const tick = () => {
    toggleSpot(Math.floor(Math.random() * spots.length));
    setTimeout(tick, 7000 + Math.random() * 7000);
  };
  setTimeout(tick, 8000);
}

if (process.stdin.isTTY) {
  process.stdin.setEncoding('utf8');
  process.stdin.on('data', (k) => {
    const c = k.trim();
    if (c === '1') toggleSpot(0);
    else if (c === '2') toggleSpot(1);
    else if (c === 'o') openBarrier();
    else if (c === 'q') process.exit(0);
  });
}

// Pilotage hors terminal interactif (scripts, tests) : kill -USR1 <pid> / -USR2 <pid>
process.on('SIGUSR1', () => toggleSpot(0));
process.on('SIGUSR2', () => toggleSpot(1));

log(`Fog simulé sur ws://0.0.0.0:${PORT}  (1/2 = bascule place, o = ouvrir barrière)`);
