
import dotenv from 'dotenv';
import mongoose from 'mongoose';

import connectDB from './config/db.js';
import AuditLog from './models/AuditLog.js';
import IotEvent from './models/IotEvent.js';

dotenv.config();

const seedDatabase = async () => {
  try {
    await connectDB();

    // Test audit event
    const audit = await AuditLog.create({
      event_type: 'BARRIER',
      action: 'ouvrir',
      actor_username: 'admin',
      result: 'DENIED',
      reason: 'parking_full',
      resource: 'barriere',
      ip_address: '192.168.1.41',
      created_at: new Date(),
    });

    // Test IoT event
    const iot = await IotEvent.create({
      source: 'PC1',
      event_type: 'PLACE_STATE',
      entity: 'place1',
      value: 'occupee',
      global_occupancy: 50,
      timestamp: new Date(),
    });

    console.log('AuditLog créé :', audit._id);
    console.log('IotEvent créé :', iot._id);
    console.log('Collections créées avec succès !');

  } catch (error) {
    console.error('Erreur :', error.message);
  } finally {
    await mongoose.disconnect();
    console.log('Connexion MongoDB fermée.');
  }
};

seedDatabase();
