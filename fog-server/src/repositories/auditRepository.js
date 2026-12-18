
const FILTER_COLUMNS = {
  eventType: "event_type",
  result: "result",
  actorUsername: "actor_username",
};
function parseMetadata(value) {
  if (!value) return null;

  if (typeof value === "object") {
    return value;
  }

  return JSON.parse(value);
}

export function createAuditRepository(database) {
  return {
    async create(entry) {
      const { metadata, ...fields } = entry;

      const [result] = await database.execute(
        `INSERT INTO audit_logs (
          actor_id, actor_username, event_type, action, result, reason,
          resource, metadata_json, ip_address
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          fields.actorId ?? null,
          fields.actorUsername ?? null,
          fields.eventType,
          fields.action,
          fields.result,
          fields.reason ?? null,
          fields.resource ?? null,
          metadata ? JSON.stringify(metadata) : null,
          fields.ipAddress ?? null,
        ]
      );

      const [rows] = await database.execute(
        "SELECT * FROM audit_logs WHERE id = ?",
        [result.insertId]
      );

      const row = rows[0];

      return {
        ...row,
        metadata: parseMetadata(row.metadata_json),
      };
    },

    async list({ filters = {}, limit = 50, offset = 0 }) {
      const clauses = [];
      const values = [];

      for (const [filter, column] of Object.entries(FILTER_COLUMNS)) {
        const value = filters[filter];

        if (value) {
          clauses.push(`${column} = ?`);
          values.push(value);
        }
      }

      if (filters.from) {
        clauses.push("created_at >= ?");
        values.push(filters.from);
      }

      if (filters.to) {
        clauses.push("created_at <= ?");
        values.push(filters.to);
      }

      const where = clauses.length
        ? `WHERE ${clauses.join(" AND ")}`
        : "";

      const [rows] = await database.execute(
        `SELECT * FROM audit_logs
         ${where}
         ORDER BY created_at DESC, id DESC
         LIMIT ? OFFSET ?`,
        [...values, Number(limit), Number(offset)]
      );

      const [countRows] = await database.execute(
        `SELECT COUNT(*) AS total FROM audit_logs ${where}`,
        values
      );

      const items = rows.map((row) => ({
        ...row,
        metadata: parseMetadata(row.metadata_json),
      }));

      return {
        items,
        total: Number(countRows[0].total),
      };
    },
  };
}
