
import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import connectDB from './config/db.js';
import iotRoutes from './routes/iotRoutes.js';
import auditRoutes from './routes/auditRoutes.js';
import chatRoutes from './routes/chatRoutes.js';

dotenv.config();

const app = express();

// Middlewares
app.use(cors());
app.use(express.json());


app.use('/api/iot', iotRoutes);
app.use('/api/audit', auditRoutes);
app.use('/api/chat', chatRoutes);
console.log(
  'Clé OpenAI chargée :',
  process.env.OPENAI_API_KEY
    ? `${process.env.OPENAI_API_KEY.slice(0, 8)}...${process.env.OPENAI_API_KEY.slice(-4)}`
    : 'ABSENTE'
);

// Route de test
app.get('/api/health', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'Cloud Backend fonctionne correctement',
  });
});

// Démarrage du serveur
const PORT = process.env.PORT || 4000;

const startServer = async () => {
  try {
    await connectDB();

    app.listen(PORT, () => {
      console.log(`Cloud Backend démarré sur http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error('Erreur de démarrage :', error);
    process.exit(1);
  }
};

startServer();
