
import IotEvent from '../models/IotEvent.js';

// Enregistrer un événement IoT
export const createIotEvent = async (req, res) => {
  try {
    const { source, event_type, entity, value, global_occupancy, metadata, timestamp } = req.body;

    if (!source || !event_type || !entity || value === undefined) {
      return res.status(400).json({
        success: false,
        message: 'Les champs source, event_type, entity et value sont obligatoires.',
      });
    }

    const event = await IotEvent.create({
      source,
      event_type,
      entity,
      value,
      global_occupancy,
      metadata,
      timestamp: timestamp || new Date(),
    });

    res.status(201).json({
      success: true,
      message: 'Événement IoT enregistré.',
      data: event,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// Récupérer l'historique IoT avec pagination
export const getIotEvents = async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit) || 10));

    const [events, total] = await Promise.all([
      IotEvent.find()
        .sort({ timestamp: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
      IotEvent.countDocuments(),
    ]);

    res.status(200).json({
      success: true,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
      data: events,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};
