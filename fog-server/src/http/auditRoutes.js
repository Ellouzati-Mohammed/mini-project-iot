import express from "express";

// Mobile query name -> Cloud query name.
const FILTERS = {
  eventType: "event_type",
  result: "result",
  actorUsername: "actor_username",
  source: "source",
  from: "from",
  to: "to",
};

function badRequest(res, message) {
  return res.status(400).json({ error: { code: "BAD_REQUEST", message } });
}

// Read-only view for the mobile ADMIN screen. The data lives in the Cloud.
export function createAuditRoutes({ cloud, authenticate, requireAdmin }) {
  const router = express.Router();

  router.get("/", authenticate, requireAdmin, async (req, res) => {
    const page = Number(req.query.page ?? 1);
    const requested = Number(req.query.limit ?? 50);
    if (!Number.isInteger(page) || page < 1) return badRequest(res, "page must be a positive integer.");
    if (!Number.isInteger(requested) || requested < 1) {
      return badRequest(res, "limit must be an integer from 1 to 100.");
    }

    const limit = Math.min(requested, 100);
    const query = { page, limit };

    for (const [name, cloudName] of Object.entries(FILTERS)) {
      const value = req.query[name];
      if (value === undefined) continue;
      const isDate = name === "from" || name === "to";
      if (typeof value !== "string" || value.length > 100 || (isDate && Number.isNaN(Date.parse(value)))) {
        return badRequest(res, `${name} filter is invalid.`);
      }
      query[cloudName] = value;
    }

    let answer;
    try {
      answer = await cloud.get("/audit", query);
    } catch (error) {
      console.warn("Could not read audit logs from the Cloud:", error.message);
      return res.status(503).json({
        error: { code: "CLOUD_UNAVAILABLE", message: "The audit history is temporarily unavailable." },
      });
    }

    return res.json({
      items: answer.data.map((log) => ({ ...log, id: log.fog_event_id ?? log._id })),
      total: answer.total,
      page,
      limit,
    });
  });

  return router;
}
