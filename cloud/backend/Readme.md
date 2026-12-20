# Smart Parking – Cloud Backend

## Présentation

Ce projet constitue la couche **Cloud locale** du système Smart Parking. Il a pour objectif de centraliser l'historique des événements IoT et les journaux d'audit dans une base de données MongoDB.

Cette couche permettra ensuite de visualiser les données historiques dans un dashboard et de les exploiter à travers un chatbot explicatif.

## Architecture

Le système Smart Parking est organisé en trois couches :

- **Edge :** ESP32 PC1 et PC2, responsables des capteurs, de la détection des places et du contrôle de la barrière.
- **Fog :** serveur Node.js/Express, responsable de la communication MQTT, de la sécurité, de l'authentification et du contrôle en temps réel.
- **Cloud :** backend Node.js/Express avec MongoDB, responsable de la centralisation et de la consultation des données historiques.

## Technologies utilisées

| Technologie | Utilisation |
|---|---|
| Node.js | Environnement serveur |
| Express.js | API REST |
| MongoDB | Base de données NoSQL |
| Mongoose | Modélisation et accès aux données |
| dotenv | Gestion des variables d'environnement |
| CORS | Gestion des accès HTTP |
| Nodemon | Redémarrage automatique en développement |

## Structure du projet

```text
backend/
│
├── src/
│   ├── config/
│   │   └── db.js
│   │
│   ├── models/
│   │   ├── AuditLog.js
│   │   └── IotEvent.js
│   │
│   ├── controllers/
│   │   ├── auditController.js
│   │   └── iotController.js
│   │
│   ├── routes/
│   │   ├── auditRoutes.js
│   │   └── iotRoutes.js
│   │
│   ├── server.js
│   └── seed.js
│
├── .env
├── .gitignore
├── package.json
└── README.md
```

## Base de données MongoDB

**Nom de la base de données :** `smart_parking_cloud`

Deux collections principales sont utilisées.

### 1. Collection `iot_events`

Elle stocke l'historique des événements provenant des équipements IoT et du système Fog.

Exemples :
- Changement d'état d'une place de parking.
- Ouverture ou fermeture de la barrière.
- Évolution du taux d'occupation.
- Changement d'état global du parking.

Exemple de document :

```json
{
  "source": "PC1",
  "event_type": "PLACE_STATE",
  "entity": "place1",
  "value": "occupee",
  "global_occupancy": 50,
  "metadata": {
    "device": "ESP32",
    "sensor": "ultrasonic"
  },
  "timestamp": "2026-12-20T15:30:00.000Z"
}
```

### 2. Collection `audit_logs`

Elle conserve les traces des actions des utilisateurs et des événements de sécurité.

Exemples :
- Connexion et déconnexion des utilisateurs.
- Tentatives d'accès non autorisées.
- Commandes de barrière acceptées ou refusées.
- Déconnexions des équipements.
- Anomalies et limitations de fréquence.

Exemple de document :

```json
{
  "event_type": "BARRIER",
  "action": "ouvrir",
  "actor_id": 1,
  "actor_username": "admin",
  "result": "DENIED",
  "reason": "parking_full",
  "resource": "barriere",
  "ip_address": "192.168.1.41",
  "metadata": {
    "message": "Ouverture refusée car le parking est plein."
  },
  "created_at": "2026-12-20T15:35:00.000Z"
}
```

## Installation

### Prérequis

- Node.js et npm
- MongoDB Server
- MongoDB Compass (facultatif, pour visualiser les données)

### 1. Installer les dépendances

```bash
npm install
```

### 2. Configurer les variables d'environnement

Créer un fichier `.env` à la racine :

```env
PORT=4000
MONGODB_URI=mongodb://127.0.0.1:27017/smart_parking_cloud
```

### 3. Démarrer le serveur

Mode développement :

```bash
npm run dev
```

Mode production :

```bash
npm start
```

Le serveur sera disponible sur :

`http://localhost:4000`

## API REST

### Vérification du serveur

| Méthode | Endpoint | Description |
|---|---|---|
| GET | `/api/health` | Vérifier le fonctionnement du backend |

### Événements IoT

| Méthode | Endpoint | Description |
|---|---|---|
| POST | `/api/iot` | Enregistrer un événement IoT |
| GET | `/api/iot` | Récupérer l'historique IoT |

Exemple avec pagination :

`GET /api/iot?page=1&limit=10`

### Journaux d'audit

| Méthode | Endpoint | Description |
|---|---|---|
| POST | `/api/audit` | Enregistrer un événement d'audit |
| GET | `/api/audit` | Récupérer les journaux d'audit |

Exemple avec pagination :

`GET /api/audit?page=1&limit=10`

## Initialisation des données de test

Pour insérer des données de démonstration :

```bash
npm run seed
```

Les documents seront enregistrés dans les collections MongoDB.

## Sécurité et fiabilité

- Les variables sensibles sont conservées dans `.env`.
- Le fichier `.env` est exclu du dépôt Git.
- Les événements sont horodatés.
- Les collections disposent d'index pour faciliter les recherches chronologiques.
- Les API proposent une pagination pour limiter le volume de données retourné.

**Remarque :** les routes actuelles permettent de tester l'enregistrement et la consultation des données. La synchronisation automatique avec le serveur Fog et les mécanismes de reprise après interruption seront intégrés dans les prochaines étapes.

## Évolutions prévues

- [ ] Synchronisation automatique des journaux d'audit depuis Fog vers MongoDB.
- [ ] Collecte automatique des événements IoT.
- [ ] Gestion des événements en cas d'indisponibilité du Cloud.
- [ ] Dashboard historique avec graphiques et filtres.
- [ ] Chatbot explicatif basé sur les données MongoDB.
- [ ] Détection des déconnexions répétées et des oscillations anormales.

---

**Projet :** Smart Parking – Challenge III  
**Composant :** Cloud Backend  
**Base de données :** MongoDB  
**Backend :** Node.js / Express.js