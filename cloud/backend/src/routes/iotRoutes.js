
import express from 'express';
import {
  createIotEvent,
  getIotEvents,
} from '../controllers/iotController.js';

const router = express.Router();

router.post('/', createIotEvent);
router.get('/', getIotEvents);

export default router;
