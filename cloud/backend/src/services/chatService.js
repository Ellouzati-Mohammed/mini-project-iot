import dotenv from "dotenv";
import Groq from "groq-sdk";

import AuditLog from "../models/AuditLog.js";
import IotEvent from "../models/IotEvent.js";

dotenv.config();

const groq = new Groq({
  apiKey: process.env.GROQ_API_KEY,
});

const MODEL = process.env.GROQ_MODEL || "llama-3.3-70b-versatile";

// =====================================================
// 1. CLASSIFICATION AUTOMATIQUE DE LA QUESTION
// =====================================================

async function classifyQuestion(question) {
  const completion = await groq.chat.completions.create({
    model: MODEL,
    messages: [
      {
        role: "system",
        content: `
Tu es un classificateur pour une application Smart Parking.

Classe chaque question dans une catégorie :

GENERAL :
Salutations, identité, présentation, objectif de l'application,
fonctionnement général, remerciements et questions sans rapport
avec les données réelles du parking.

PARKING :
État des places, occupation, capteurs, barrière, utilisateurs,
tentatives d'accès, historique, événements IoT et logs d'audit.

Réponds avec un seul mot : GENERAL ou PARKING.
        `,
      },
      {
        role: "user",
        content: question,
      },
    ],
    temperature: 0,
    max_tokens: 20,
  });

  const raw = completion.choices[0]?.message?.content || "";

  console.log("Réponse brute du classificateur Groq :", raw);

  const normalized = raw.trim().toUpperCase();

  if (/\bGENERAL\b/.test(normalized)) {
    return "GENERAL";
  }

  if (/\bPARKING\b/.test(normalized)) {
    return "PARKING";
  }

  // Sécurité : si Groq donne une réponse inattendue,
  // on utilise une classification de secours.
  const q = question
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

  const parkingKeywords = [
    "parking",
    "place",
    "barriere",
    "capteur",
    "iot",
    "occupation",
    "occupee",
    "libre",
    "audit",
    "log",
    "evenement",
    "historique",
    "acces",
    "ouvrir",
    "fermer",
    "refuse",
    "denied",
  ];

  const isParking = parkingKeywords.some((word) =>
    q.includes(word)
  );

  return isParking ? "PARKING" : "GENERAL";
}

// =====================================================
// 2. RÉPONSE AUX QUESTIONS GÉNÉRALES
//    AUCUN ACCÈS À MONGODB
// =====================================================

async function answerGeneralQuestion(question) {
  const completion = await groq.chat.completions.create({
    model: MODEL,
    messages: [
      {
        role: "system",
        content: `
Tu es l'assistant intelligent d'une application Smart Parking IoT.

Tu réponds en français, de manière naturelle, simple et concise.

Tu peux expliquer :
- L'objectif de l'application.
- Le fonctionnement du Smart Parking.
- Le rôle des composants IoT, Edge, Fog et Cloud.
- Les fonctionnalités de l'application.
- Ton rôle comme assistant.

Règles importantes :
- Ne prétends pas connaître l'identité de l'utilisateur.
- Si l'utilisateur demande "Qui suis-je ?", explique que tu ne disposes
  pas de ses informations personnelles.
- Ne prétends pas avoir consulté une base de données.
- Ne fabrique aucune information personnelle.
- Réponds en quelques phrases maximum.
        `,
      },
      {
        role: "user",
        content: question,
      },
    ],
    temperature: 0.4,
    max_tokens: 200,
  });

  return completion.choices[0]?.message?.content?.trim()
    || "Je n'ai pas pu générer une réponse.";
}

// =====================================================
// 3. DÉTERMINER LA PÉRIODE DEMANDÉE
// =====================================================

function getPeriodStart(question) {
  const q = question.toLowerCase();
  const now = new Date();

  if (q.includes("aujourd'hui") || q.includes("aujourd’hui")) {
    const start = new Date(now);
    start.setHours(0, 0, 0, 0);
    return start;
  }

  if (q.includes("hier")) {
    const start = new Date(now);
    start.setDate(start.getDate() - 1);
    start.setHours(0, 0, 0, 0);
    return start;
  }

  if (
    q.includes("cette semaine") ||
    q.includes("7 derniers jours") ||
    q.includes("sept derniers jours")
  ) {
    return new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  }

  if (
    q.includes("ce mois") ||
    q.includes("ce mois-ci") ||
    q.includes("30 derniers jours")
  ) {
    return new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
  }

  // Par défaut : dernières 24 heures
  return new Date(now.getTime() - 24 * 60 * 60 * 1000);
}

// =====================================================
// 4. RÉCUPÉRER LES DONNÉES DE MONGODB
//    UNIQUEMENT POUR LES QUESTIONS PARKING
// =====================================================

async function getParkingData(question) {
  const periodStart = getPeriodStart(question);

  const [iotEvents, auditLogs] = await Promise.all([
    IotEvent.find({
      timestamp: { $gte: periodStart },
    })
      .sort({ timestamp: -1 })
      .limit(40)
      .lean(),

    AuditLog.find({
      created_at: { $gte: periodStart },
    })
      .sort({ created_at: -1 })
      .limit(40)
      .lean(),
  ]);

  return { iotEvents, auditLogs };
}

// =====================================================
// 5. PRÉPARER LES SOURCES POUR LA RÉPONSE
// =====================================================

function formatSources(iotEvents, auditLogs) {
  const iotSources = iotEvents.map((event) => ({
    collection: "iot_events",
    id: event._id.toString(),
    source: event.source,
    event_type: event.event_type,
    entity: event.entity,
    value: event.value,
    global_occupancy: event.global_occupancy,
    timestamp: event.timestamp,
  }));

  const auditSources = auditLogs.map((log) => ({
    collection: "audit_logs",
    id: log._id.toString(),
    event_type: log.event_type,
    action: log.action,
    actor_username: log.actor_username,
    result: log.result,
    reason: log.reason,
    resource: log.resource,
    ip_address: log.ip_address,
    created_at: log.created_at,
  }));

  return [...iotSources, ...auditSources];
}

// =====================================================
// 6. RÉPONSE AUX QUESTIONS PARKING
//    UTILISE LES DONNÉES MONGODB
// =====================================================

async function answerParkingQuestion(question, sources) {
  if (sources.length === 0) {
    return "Je n'ai trouvé aucun événement correspondant dans les données disponibles pour la période demandée.";
  }

  const completion = await groq.chat.completions.create({
    model: MODEL,
    messages: [
      {
        role: "system",
        content: `
Tu es un assistant spécialisé dans la supervision d'un Smart Parking IoT.

Tu réponds en français et de manière concise.

Tu dois utiliser EXCLUSIVEMENT les données MongoDB fournies.

RÈGLES :
1. Ne fabrique aucune information.
2. Ne confonds pas les événements IoT et les logs d'audit.
3. PLACE_STATE décrit l'état d'une place.
4. Les logs d'audit décrivent les actions et leurs résultats.
5. DENIED signifie que l'action a été refusée.
6. OK ou SUCCESS signifie que l'action a réussi uniquement si cette valeur
   apparaît dans les données.
7. Ne considère pas automatiquement une occupation de 50 % comme un parking plein.
8. Si une information est absente, indique-le clairement.
9. Ne prétends pas que les données représentent tout l'historique si elles
   ne couvrent qu'une période limitée.
10. Réponds directement à la question.
        `,
      },
      {
        role: "user",
        content: `
QUESTION :
${question}

DONNÉES MONGODB :
${JSON.stringify(sources, null, 2)}
        `,
      },
    ],
    temperature: 0.2,
    max_tokens: 300,
  });

  return completion.choices[0]?.message?.content?.trim()
    || "Je n'ai pas pu analyser les événements.";
}

// =====================================================
// 7. FONCTION PRINCIPALE
// =====================================================

export async function processChatQuestion(question) {
  if (!question || typeof question !== "string") {
    throw new Error("La question est obligatoire.");
  }

  const cleanQuestion = question.trim();

  if (!cleanQuestion) {
    throw new Error("La question ne peut pas être vide.");
  }

  // Première étape : classifier la question avec Groq
  const intent = await classifyQuestion(cleanQuestion);

  console.log("Question :", cleanQuestion);
  console.log("Intention détectée :", intent);

  // Cas 1 : question générale
  // AUCUNE REQUÊTE MONGODB
  if (intent === "GENERAL") {
    const answer = await answerGeneralQuestion(cleanQuestion);

    return {
      answer,
      intent: "GENERAL",
      sources: [],
    };
  }

  // Cas 2 : question concernant le parking
  // ACCÈS À MONGODB
  const { iotEvents, auditLogs } =
    await getParkingData(cleanQuestion);

  const sources = formatSources(iotEvents, auditLogs);

  const answer = await answerParkingQuestion(
    cleanQuestion,
    sources
  );

  return {
    answer,
    intent: "PARKING",
    sources,
  };
}