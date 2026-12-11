# Smart Parking — application mobile (Challenge I : du fetch polling à MQTT)

App Expo / React Native qui supervise le mini-parking (2 places, barrière, état global)
en **temps réel via WebSocket** — plus aucun polling HTTP.

## Lancer

```bash
npm install
cp .env.example .env        # puis mettre l'IP LAN du PC qui héberge le serveur Fog
npx expo start              # scanner le QR code avec Expo Go
```

`.env` : `EXPO_PUBLIC_FOG_WS_URL=ws://192.168.1.60:3000`
(l'ancienne variable `EXPO_PUBLIC_FOG_API_URL` reste acceptée : `http://` est converti en `ws://`).
Téléphone et PC doivent être sur le même Wi-Fi.

## Tester sans Wokwi ni Mosquitto

```bash
cd fog-mock && npm install && npm start     # serveur Fog simulé sur ws://0.0.0.0:3000
```
Clavier : `1` / `2` = bascule la place 1 / 2 · `o` = ouvre la barrière · `AUTO=0 npm start` désactive les changements aléatoires.

