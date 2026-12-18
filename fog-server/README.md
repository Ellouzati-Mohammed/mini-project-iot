# Fog server

The Fog server bridges MQTT parking sensors and the mobile app. It requires Node.js 22 or newer and a Mosquitto broker.

## Setup

From the repository root:

```sh
cd fog-server
npm install
cp .env.example .env
```

Edit `.env` before starting the server. Set a random `JWT_SECRET` of at least 32 characters, the admin and client usernames and strong passwords, and the correct `MQTT_URL`. The MQTT username and password are optional while the broker allows anonymous connections.

Start the service with `npm start`; use `npm run dev` while developing. The SQLite database is created at `data/parking.db`. On its first start, the server creates an ADMIN and CLIENT from the four account environment variables, only when the users table is empty. Later environment changes do not replace existing accounts.

Tests use an in-memory SQLite database:

```sh
cd fog-server
npm test
```

## HTTP API

All errors use `{ "error": { "code": "...", "message": "..." } }`.

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| `GET` | `/health` | Public | Liveness check |
| `POST` | `/api/auth/login` | Public, rate-limited | Accepts `{ "username": "...", "password": "..." }`; returns a JWT and user |
| `GET` | `/api/auth/me` | Authenticated | Returns the current user |
| `GET` | `/api/parking` | Authenticated | Returns validated place, barrier, device status, occupancy and capacity |
| `POST` | `/api/parking/barriere` | ADMIN | Requests a barrier open or close |
| `GET` | `/api/audit` | ADMIN | Returns filtered, paginated audit records (default 50, maximum 200) |

Send protected HTTP requests with `Authorization: Bearer <JWT>`. Opening examples:

```json
{ "commande": "ouvrir" }
{ "commande": "ouvrir", "motif": "sortie" }
{ "commande": "ouvrir", "motif": "urgence" }
{ "commande": "fermer" }
```

Normal opening is denied when the validated occupancy reaches `PARKING_CAPACITY` or either sensor state is unknown. This project has two sensors, so configure a capacity from 1 to 2. `sortie` and `urgence` bypass the capacity check for ADMINs only. All barrier commands are rate-limited in the barrier service.

Audit filters include `eventType`, `result`, `actorUsername`, `from`, and `to`; pagination uses `page` and `limit`.

## WebSocket

Connect to `ws://<fog-host>:3000/`. Authenticate either with `?token=<JWT>` or, preferably, by sending this as the first WebSocket message:

```json
{ "type": "auth", "token": "<JWT>" }
```

Only authenticated clients receive parking snapshots. ADMIN users can send the existing mobile command shape:

```json
{ "type": "barrier_command", "action": "open" }
{ "type": "barrier_command", "action": "close" }
{ "type": "barrier_command", "action": "open", "motif": "urgence" }
```

The server returns a `command_result`; ADMIN WebSocket clients also receive `audit_event` messages. The mobile app must first add a login flow for `/api/auth/login`, safely retain the JWT, send the first-message authentication before sending commands, and handle auth failures. Until that mobile change is made, the current unauthenticated WebSocket client will be disconnected.

## MQTT contract

The Fog subscribes to `parking/#`. Valid values are exact, case-sensitive strings:

| Topic | Values |
| --- | --- |
| `parking/place1`, `parking/place2` | `occupee`, `libre` |
| `parking/barriere/etat` | `ouvert`, `ferme` |
| `parking/status/pc1`, `parking/status/pc2`, `parking/status/fog` | `online`, `offline` |
| `parking/barriere/commande` | Fog publishes `ouvrir`, `fermer`, or the configured exception payload |

Empty, oversized, malformed, and unknown-topic publications are audited. Place states are committed immediately on the first retained value after startup; later changes must remain stable for `DEBOUNCE_MS`. Rapid flips produce one `ANOMALIE` record per burst.

`EXIT_COMMAND_PAYLOAD` and `EMERGENCY_COMMAND_PAYLOAD` default to `sortie` and `urgence`. MQTT does not identify the publishing client to subscribers; the broker ACL, not Fog-side detection, must prevent unauthorized publications. The Fog can only flag command-topic messages it did not recently publish itself.

## Broker and device work still required

The current broker configuration permits anonymous connections. For deployment, configure a Mosquitto password file and ACL, disable anonymous access, and enable persistence. Example ACL entries (create matching users with `mosquitto_passwd`):

```text
user fog
topic read parking/#
topic write parking/barriere/commande
topic write parking/status/fog

user pc1
topic write parking/place1
topic write parking/place2
topic write parking/status/pc1

user pc2
topic read parking/place1
topic read parking/place2
topic read parking/barriere/commande
topic write parking/barriere/etat
topic write parking/status/pc2
```

For example, create the password file and add the Fog and ESP32 accounts:

```sh
sudo mosquitto_passwd -c /etc/mosquitto/passwd fog
sudo mosquitto_passwd /etc/mosquitto/passwd pc1
sudo mosquitto_passwd /etc/mosquitto/passwd pc2
```

Set these directives in the broker configuration (adjust paths for the installation):

```text
allow_anonymous false
password_file /etc/mosquitto/passwd
acl_file /etc/mosquitto/acl
persistence true
```

Use the corresponding per-device username and password in each firmware. Because PC1's client ID changes per chip, its broker permissions should be based on username.

Both ESP32s currently lack Last Will messages. PC1's `PubSubClient` connection should set its will and publish online after connecting:

```cpp
mqtt.connect(clientId.c_str(), MQTT_USERNAME, MQTT_PASSWORD,
             "parking/status/pc1", 1, true, "offline");
mqtt.publish("parking/status/pc1", "online", true);
```

For PC2's Arduino `MQTT` client, configure its will before connecting and publish its online status after a successful connection:

```cpp
mqtt.setWill("parking/status/pc2", "offline", true, 1);
mqtt.publish("parking/status/pc2", "online", true, 1);
```

Option A for exit and emergency requires a PC2 firmware change: accept `sortie` and `urgence` as opening commands without the capacity check, and suspend its full-parking auto-close while that exception is active. Clear the exception when a `fermer` command is handled. Without this firmware change, Fog can authorize and audit exceptions, but PC2 will still refuse or re-close the barrier when full.

Adapt the PC2 command handler and auto-close check along these lines:

```cpp
bool ouvertureExceptionnelle = false;

if (c == "sortie" || c == "urgence") {
  ouvertureExceptionnelle = true;
  bouger(true);
}
else if (c == "fermer") {
  ouvertureExceptionnelle = false;
  bouger(false);
}

if (!ouvertureExceptionnelle && occupee[0] && occupee[1] && ouverte) {
  bouger(false);
}
```

Set `MQTT_URL` in the Fog's `.env` to the actual broker address. The ESP32 firmware currently points to `10.84.170.39`, while the previous Fog example used a different address.
