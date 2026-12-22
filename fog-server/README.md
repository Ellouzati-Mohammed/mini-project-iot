# Fog server

Connects the ESP32 boards (MQTT) to the mobile app (REST + WebSocket) and forwards
history and audit records to the local Cloud (`../cloud/backend`).
The Fog has **no database**.

## Structure

```
src/
  index.js      start-up
  app.js        wires the parts together
  config/       reads .env
  auth/         two accounts (.env), JWT
  parking/      state, validation/debounce, barrier rules
  mqtt/         broker client and messages
  ws/           mobile WebSocket
  http/         REST routes
  cloud/        record format (recorder.js) and delivery with retry (cloudClient.js)
broker/         Mosquitto config and ACL
scripts/        live MQTT check
test/           automated tests
data/           outbox of records not yet accepted by the Cloud (created at run time)
```

## Run

1. Start MongoDB, then the Cloud: `cd ../cloud/backend && npm install && npm run dev`
2. Start Mosquitto with `broker/smart-parking.conf` and `broker/acl.example`
   (create users `fog`, `pc1`, `pc2` with `mosquitto_passwd`).
3. `cp .env.example .env`, fill in the passwords and a `JWT_SECRET` of 32+ characters.
4. `npm install && npm start`

`npm test` needs no broker, database or Cloud.
`npm run test:local-mqtt` needs the Fog and broker running, plus the boards' `secrets.h` files.

## What goes to the Cloud

| Data | Endpoint | Content |
| --- | --- | --- |
| Places, barrier | `POST /api/iot` | `PLACE_STATE` / `BARRIER_STATE`, source, occupancy %, time (changes only) |
| Audit | `POST /api/audit` | `CONNEXION`, `COUPURE`, `TENTATIVE`, `ERREUR` with `OK`, `DENIED`, `RATE_LIMITED`, `ANOMALIE` |

If the Cloud is down, records stay in `data/outbox.jsonl` (up to 5000) and are sent
in order when it returns. `GET /health` shows how many are waiting. A record can be
stored twice if the Cloud saves it but its answer is lost.

## API (mobile)

| Method | Path | Access |
| --- | --- | --- |
| `POST` | `/api/auth/login` | public, rate-limited |
| `GET` | `/api/auth/me` | signed in |
| `GET` | `/api/parking` | signed in |
| `POST` | `/api/parking/barriere` | ADMIN: `{ "commande": "ouvrir" \| "fermer", "motif": "sortie" \| "urgence" }` |
| `GET` | `/api/audit` | ADMIN, read from the Cloud. Filters: `eventType`, `result`, `source`, `actorUsername`, `from`, `to`, `page`, `limit` (max 100) |

WebSocket: send `{ "type": "auth", "token": "..." }` first. ADMINs also receive `audit_event` messages.

## MQTT topics

| Topic | Values |
| --- | --- |
| `parking/place1`, `parking/place2` | `occupee`, `libre` |
| `parking/barriere/etat` | `ouvert`, `ferme` |
| `parking/barriere/commande` | `ouvrir`, `fermer`, `sortie`, `urgence` (published by the Fog only) |
| `parking/status/pc1`, `pc2`, `fog` | `online`, `offline` (LWT) |

## Wokwi

- **VS Code extension** (`wokwi.toml`): it includes its own private gateway. In `secrets.h` use
  `host.wokwi.internal` if Mosquitto runs on the same PC, otherwise that PC's IP. Wi-Fi: `Wokwi-GUEST`.
- **wokwi.com in the browser:** the public gateway cannot reach your computer.
