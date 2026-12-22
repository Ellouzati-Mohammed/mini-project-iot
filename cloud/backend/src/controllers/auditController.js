import AuditLog from '../models/AuditLog.js';

// Enregistrer un événement d'audit
export const createAuditLog = async (req, res) => {
  try {
    const {
      event_type,
      action,
      actor_id,
      actor_username,
      result,
      reason,
      resource,
      ip_address,
      metadata,
      fog_event_id,
      created_at,
    } = req.body;

    if (!event_type || !action || !result) {
      return res.status(400).json({
        success: false,
        message: 'Les champs event_type, action et result sont obligatoires.',
      });
    }

    const audit = await AuditLog.create({
      event_type,
      action,
      actor_id,
      actor_username,
      result,
      reason,
      resource,
      ip_address,
      metadata,
      fog_event_id,
      created_at: created_at || new Date(),
    });

    return res.status(201).json({
      success: true,
      message: 'Événement d’audit enregistré.',
      data: audit,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// Récupérer les événements d'audit avec pagination
export const getAuditLogs = async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit) || 10));

    // Optional filters (used by the Fog for the mobile ADMIN view).
    const filter = {};
    const fields = {
      event_type: 'event_type',
      result: 'result',
      actor_username: 'actor_username',
      source: 'metadata.source',
    };
    for (const [param, field] of Object.entries(fields)) {
      if (typeof req.query[param] === 'string') filter[field] = req.query[param];
    }
    for (const [param, operator] of [['from', '$gte'], ['to', '$lte']]) {
      const date = new Date(req.query[param] ?? NaN);
      if (!Number.isNaN(date.getTime())) {
        filter.created_at = { ...filter.created_at, [operator]: date };
      }
    }

    const [logs, total] = await Promise.all([
      AuditLog.find(filter)
        .sort({ created_at: -1 })
        .skip((page - 1) * limit)
        .limit(limit),

      AuditLog.countDocuments(filter),
    ]);

    return res.status(200).json({
      success: true,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
      data: logs,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};