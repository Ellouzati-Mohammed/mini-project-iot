
function parseDate(value, name) {
  if (value === undefined) return undefined;

  if (typeof value !== "string" || Number.isNaN(Date.parse(value))) {
    const error = new Error(`Invalid ${name} date filter.`);
    error.status = 400;
    throw error;
  }

  return new Date(value).toISOString();
}

export function createAuditController(auditService) {
  return {
    async getAuditLogs(req, res) {
      const requestedLimit =
        req.query.limit === undefined ? 50 : Number(req.query.limit);

      const page =
        req.query.page === undefined ? 1 : Number(req.query.page);

      if (!Number.isInteger(requestedLimit) || requestedLimit < 1) {
        return res.status(400).json({
          error: {
            code: "BAD_REQUEST",
            message: "limit must be an integer from 1 to 200.",
          },
        });
      }

      if (!Number.isInteger(page) || page < 1) {
        return res.status(400).json({
          error: {
            code: "BAD_REQUEST",
            message: "page must be a positive integer.",
          },
        });
      }

      const filters = {
        eventType: req.query.eventType,
        result: req.query.result,
        actorUsername: req.query.actorUsername,
        from: parseDate(req.query.from, "from"),
        to: parseDate(req.query.to, "to"),
      };

      for (const [key, value] of Object.entries(filters)) {
        if (
          value !== undefined &&
          (typeof value !== "string" || value.length > 100)
        ) {
          return res.status(400).json({
            error: {
              code: "BAD_REQUEST",
              message: `${key} filter is invalid.`,
            },
          });
        }
      }

      const limit = Math.min(requestedLimit, 200);

      const result = await auditService.list({
        filters,
        limit,
        offset: (page - 1) * limit,
      });

      return res.json({ ...result, page, limit });
    },
  };
}
