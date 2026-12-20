# Smart Parking – Cloud Backend

## Présentation

Ce projet constitue la couche **Cloud locale** du système Smart Parking. Il a pour objectif de centraliser l'historique des événements IoT et les journaux d'audit dans une base de données MongoDB.

Cette couche permet de consulter les données historiques à travers des API REST et de les exploiter dans un chatbot intelligent capable de répondre aux questions en langage naturel.

## Architecture

Le système Smart Parking est organisé en trois couches :

- **Edge :** ESP32 PC1 et PC2, responsables des capteurs, de la détection des places et du contrôle de la barrière.
- **Fog :** serveur Node.js/Express, responsable de la communication MQTT, de la sécurité, de l'authentification et du contrôle en temps réel.
- **Cloud :** backend Node.js/Express avec MongoDB, responsable de la centralisation et de la consultation des données historiques, ainsi que du chatbot explicatif.

## Technologies utilisées

| Technologie | Utilisation |
|---|---|
| Node.js | Environnement serveur |
| Express.js | API REST |
| MongoDB | Base de données NoSQL |
| Mongoose | Modélisation et accès aux données |
| Groq API | Intelligence artificielle du chatbot |
| Llama 3.3 70B | Modèle de langage |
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
│   │   ├── iotController.js
│   │   └── chatController.js
│   │
│   ├── routes/
│   │   ├── auditRoutes.js
│   │   ├── iotRoutes.js
│   │   └── chatRoutes.js
│   │
│   ├── services/
│   │   └── chatService.js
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

Elle conserve les traces des actions des utilisateurs et les événements de sécurité.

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

- Node.js et npm.
- MongoDB Server.
- MongoDB Compass (facultatif, pour visualiser les données).
- Une clé API Groq pour le chatbot.

### 1. Installer les dépendances

```bash
npm install
```

### 2. Configurer les variables d'environnement

Créer un fichier `.env` à la racine du backend :

```env
PORT=4000
MONGODB_URI=mongodb://127.0.0.1:27017/smart_parking_cloud

GROQ_API_KEY=votre_cle_api_groq
GROQ_MODEL=llama-3.3-70b-versatile
```

**Important :** le fichier `.env` contient des informations sensibles. Il doit être exclu du dépôt Git.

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

### 1. Vérification du serveur

| Méthode | Endpoint | Description |
|---|---|---|
| GET | `/api/health` | Vérifier le fonctionnement du backend |

### 2. Événements IoT

| Méthode | Endpoint | Description |
|---|---|---|
| POST | `/api/iot` | Enregistrer un événement IoT |
| GET | `/api/iot` | Récupérer l'historique IoT |

Exemple avec pagination :

```http
GET /api/iot?page=1&limit=10
```

### 3. Journaux d'audit

| Méthode | Endpoint | Description |
|---|---|---|
| POST | `/api/audit` | Enregistrer un événement d'audit |
| GET | `/api/audit` | Récupérer les journaux d'audit |

Exemple avec pagination :

```http
GET /api/audit?page=1&limit=10
```

### 4. Chatbot intelligent

Le backend Cloud intègre un chatbot explicatif basé sur l'intelligence artificielle **Groq** et le modèle Llama 3.3 70B.

Il permet aux utilisateurs d'interroger le système Smart Parking en langage naturel.

Le chatbot réalise une classification automatique des questions afin de déterminer si une consultation de MongoDB est nécessaire.

#### Classification des questions

Deux catégories de questions sont prises en charge :

**Questions générales (`GENERAL`)**

Elles concernent notamment :
- Les salutations et les remerciements.
- L'objectif de l'application.
- La présentation du système.
- Le fonctionnement des composants Edge, Fog et Cloud.
- Les fonctionnalités générales du Smart Parking.

Ces questions sont traitées directement par Groq, sans consultation de MongoDB.

**Questions relatives au parking (`PARKING`)**

Elles concernent notamment :
- L'état des places de parking.
- Le taux d'occupation.
- Les commandes de la barrière.
- Les tentatives d'accès.
- Les événements IoT.
- Les journaux d'audit.
- L'historique des opérations.

Ces questions déclenchent une consultation des collections `iot_events` et `audit_logs`. Les données récupérées sont ensuite transmises à Groq pour générer une réponse contextualisée.

#### Endpoint du chatbot

| Méthode | Endpoint | Description |
|---|---|---|
| POST | `/api/chat` | Envoyer une question et recevoir une réponse intelligente |

#### Exemple de requête

```json
{
  "question": "Pourquoi la barrière a été refusée ?"
}
```

#### Exemple de réponse

```json
{
  "success": true,
  "question": "Pourquoi la barrière a été refusée ?",
  "intent": "PARKING",
  "answer": "La tentative d'ouverture de la barrière a été refusée car le parking était plein.",
  "sources": [
    {
      "collection": "audit_logs",
      "action": "ouvrir",
      "result": "DENIED",
      "reason": "parking_full"
    }
  ]
}
```

#### Exemple pour une question générale

Requête :

```json
{
  "question": "Quel est votre objectif ?"
}
```

Réponse :

```json
{
  "success": true,
  "question": "Quel est votre objectif ?",
  "intent": "GENERAL",
  "answer": "Je suis l'assistant intelligent du système Smart Parking. Mon rôle est d'aider à comprendre son fonctionnement et ses événements.",
  "sources": []
}
```

#### Fonctionnement du chatbot

Le traitement suit les étapes suivantes :

1. Réception de la question via l'API REST.
2. Classification automatique de l'intention avec Groq.
3. Si la question est générale, génération directe d'une réponse par l'IA.
4. Si la question concerne le parking, consultation des données MongoDB.
5. Transmission des données pertinentes au modèle d'IA.
6. Génération et retour d'une réponse contextualisée avec ses sources.

**Remarque :** les questions générales ne déclenchent aucune requête vers MongoDB. Les questions relatives au parking utilisent les données disponibles dans la base.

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
- Le chatbot utilise les données disponibles pour éviter de générer des informations non vérifiées.
- Les réponses générales sont séparées des réponses nécessitant une consultation de MongoDB.

## Évolutions prévues

- [ ] Synchronisation automatique des journaux d'audit depuis Fog vers MongoDB.
- [ ] Collecte automatique des événements IoT.
- [ ] Gestion des événements en cas d'indisponibilité du Cloud.
- [ ] Dashboard historique avec graphiques et filtres.
- [x] Chatbot explicatif basé sur Groq et les données MongoDB.
- [x] Classification automatique des questions générales et parking.
- [x] Séparation des réponses IA et des consultations MongoDB.
- [ ] Amélioration de la détection des anomalies et des comportements inhabituels.

---

**Projet :** Smart Parking – Challenge III  
**Composant :** Cloud Backend  
**Base de données :** MongoDB  
**Backend :** Node.js / Express.js  
**Intelligence artificielle :** Groq API / Llama 3.3 70B