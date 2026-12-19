# Fog server

The Fog server bridges MQTT parking sensors and the mobile app. It requires Node.js 22 or newer and a Mosquitto broker.

## Setup

From the repository root:

```sh
cd fog-server
npm install
cp .env.example .env
```

Edit `.env` before starting the server. Set a random `JWT_SECRET` of at least 32 characters, MySQL connection settings, admin and client usernames and strong passwords, and the Fog MQTT password. The checked-in `.env.example` contains placeholders only.

Start MySQL and create the `smart_parking` database and a least-privileged `parking_app` user. The local Fog config uses the MySQL Unix socket, avoiding insecure RSA public-key retrieval over TCP. For a fresh local MySQL installation, create the database/user from an administrative MySQL prompt:

```sql
CREATE DATABASE smart_parking CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'parking_app'@'localhost' IDENTIFIED BY RANDOM PASSWORD;
GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, INDEX, REFERENCES
  ON smart_parking.* TO 'parking_app'@'localhost';
```

MySQL prints the generated password once; copy it directly into `DB_PASSWORD` in the ignored `.env` and do not share it. On startup, the Fog creates the tables and indexes from `database/schema.sql`, then creates ADMIN and CLIENT accounts from the four account environment variables only if the `users` table is empty. Later environment changes do not replace existing accounts.

Start the service with `npm start`; use `npm run dev` while developing. Tests use in-memory repository doubles and do not require a running MySQL server:

```sh
cd fog-server
npm test
```

For a local broker integration check (Fog and Mosquitto must already be running, and both ignored device `secrets.h` files must have the broker passwords), use:

```sh
npm run test:local-mqtt
```

This uses local MQTT clients to simulate PC1 publishing sensor/status updates and PC2 receiving barrier commands and publishing barrier state. It checks the capacity rule and ACL denials. It restores the original retained place states and leaves the simulated PC status topics `offline`. No physical barrier is actuated, and this does not execute the ESP32 firmware.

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

## Secure local Mosquitto broker

The broker host for this local setup is `10.82.160.111`, with Mosquitto listening on port `1883`. The root Mosquitto config already enables persistence. The current `/etc/mosquitto/conf.d/lan.conf` permits anonymous clients; replace it with `broker/smart-parking.conf` after creating credentials and the ACL.

Create separate broker accounts. `mosquitto_passwd` prompts for each password without putting it in the command line. If `/etc/mosquitto/passwd` already exists, omit `-c`; use `-c` only when creating it for the first time:

```sh
sudo -A mosquitto_passwd -c /etc/mosquitto/passwd fog
sudo -A mosquitto_passwd /etc/mosquitto/passwd pc1
sudo -A mosquitto_passwd /etc/mosquitto/passwd pc2
sudo -A chown root:mosquitto /etc/mosquitto/passwd
sudo -A chmod 640 /etc/mosquitto/passwd
```

Install the restrictive ACL and broker settings:

```sh
sudo -A install -o root -g mosquitto -m 640 fog-server/broker/acl.example /etc/mosquitto/acl
sudo -A install -o root -g mosquitto -m 640 fog-server/broker/smart-parking.conf /etc/mosquitto/conf.d/lan.conf
sudo -A systemctl restart mosquitto
sudo -A systemctl --no-pager --full status mosquitto
```

`broker/acl.example` grants Fog read access to parking topics and write access only to barrier commands and its own status. PC1 can publish only sensor values and its own status. PC2 can read sensor values and commands, and publish only barrier state and its own status. Persistence stays enabled in `/etc/mosquitto/mosquitto.conf`.

The ACL source is [broker/acl.example](./broker/acl.example); keep the actual password file and credentials out of Git. If the restart fails, inspect `sudo -A journalctl -u mosquitto -n 50 --no-pager` and correct the config before continuing.

## ESP32 credentials and firmware

For each board, copy `include/secrets.h.example` to `include/secrets.h` in its project directory (if it is not already present). The private headers are ignored by the repository. Set the Wi-Fi network shared by the boards and Fog, the broker host `10.82.160.111`, and the account password you created for that board. PC1 uses account `pc1`; PC2 uses `pc2`. Do not paste passwords into tracked source files or share them in chat.

Both boards publish retained `online` status and register retained `offline` LWT values. PC1 retains its two sensor states. PC2's `sortie` and `urgence` commands bypass capacity rejection and suspend the full-parking auto-close for at most 30 seconds; an explicit `fermer` closes immediately. Normal openings still require a free space. PC1's client ID changes per chip, so broker access is assigned by username.

## Local end-to-end test (physical boards)

For Wokwi, use `Wokwi-GUEST` with an empty Wi-Fi password. The free public Wokwi gateway cannot reach this local broker; connecting the simulator to `host.wokwi.internal` requires the paid Private IoT Gateway. Do not send the real MQTT credentials through the public gateway. A physical board on the same Wi-Fi/LAN or the local MQTT-client simulation above can reach this broker.

1. Make sure both ESP32s and this Fog computer are connected to the same Wi-Fi/LAN. Confirm the Fog computer still has broker IP `10.82.160.111`; update `.env` and both local `secrets.h` files if its address changes. If a host firewall is enabled, allow inbound TCP port 1883 only from the trusted local network.
2. Create the Mosquitto accounts/ACL above and confirm the broker service restarts successfully. Do not continue while Mosquitto is still allowing anonymous clients or reporting config errors.
3. Enter the `fog` password in the ignored `fog-server/.env` as `MQTT_PASSWORD`. Enter the matching `pc1` and `pc2` passwords in their respective ignored `include/secrets.h` files. Set the MySQL credentials in `.env`, start MySQL, and ensure the `smart_parking` database exists.
4. Build each firmware from the repository root:

   ```sh
   pio run -d PC1/esp32-places
   pio run -d PC2/esp32-acces
   ```

5. In two terminals, upload and monitor one board at a time (adjust serial ports):

   ```sh
   pio run -d PC1/esp32-places -t upload
   pio device monitor -d PC1/esp32-places
   ```

   ```sh
   pio run -d PC2/esp32-acces -t upload
   pio device monitor -d PC2/esp32-acces
   ```

6. Start the Fog with `cd fog-server && npm start`. Check the logs for an MQTT connection and confirm no authentication/ACL errors.
7. Watch the Fog and both serial monitors. Verify retained `parking/status/pc1` and `pc2` become `online`, change sensor occupancy and observe `parking/place1`/`place2` in the Fog log, then confirm PC2 reports `parking/barriere/etat`. This avoids putting a real broker password in shell history or process arguments.
8. Test controls using the mobile app's authenticated ADMIN session or the REST API. First test normal open with a free spot, then fill both places and verify normal open is denied. Test `sortie` and `urgence` only with the barrier/servo area clear; confirm PC2 leaves the barrier open until `fermer` or the 30-second failsafe. Confirm `parking/status/pc1`/`pc2` become `offline` after powering down each board.
9. Verify the ACL rejects unauthorized actions: `pc1` must not publish barrier commands, and `pc2` must not publish place states. Treat expected broker denial messages as a successful security check.

Do not post the `.env`, secrets headers, passwords, or terminal output containing them. Once the physical path works, Wokwi can be tested separately only if its network can route to this broker (or an explicitly configured secure tunnel is used); do not expose port 1883 publicly for convenience.
