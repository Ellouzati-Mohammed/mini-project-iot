const FILTER_COLUMNS = {
  eventType: "event_type",
  result: "result",
  actorUsername: "actor_username",
};

export function createAuditRepository(database) {
  const insert = database.prepare(`
    INSERT INTO audit_logs (
      actor_id, actor_username, event_type, action, result, reason,
      resource, metadata_json, ip_address
    ) VALUES (
      @actorId, @actorUsername, @eventType, @action, @result, @reason,
      @resource, @metadataJson, @ipAddress
    )
  `);

  return {
    create(entry) {
      const { metadata, ...fields } = entry;
      const result = insert.run({
        ...fields,
        metadataJson: metadata ? JSON.stringify(metadata) : null,
      });
      return database.prepare("SELECT * FROM audit_logs WHERE id = ?").get(result.lastInsertRowid);
    },

    list({ filters, limit, offset }) {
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

      const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
      const items = database
        .prepare(`SELECT * FROM audit_logs ${where} ORDER BY created_at DESC, id DESC LIMIT ? OFFSET ?`)
        .all(...values, limit, offset)
        .map((row) => ({
          ...row,
          metadata: row.metadata_json ? JSON.parse(row.metadata_json) : null,
        }));
      const total = database.prepare(`SELECT COUNT(*) AS total FROM audit_logs ${where}`).get(...values).total;

      return { items, total };
    },
  };
}
