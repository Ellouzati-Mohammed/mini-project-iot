import express from "express";
import {
  controlBarrier,
  getParkingState
} from "../controllers/parkingController.js";

const router = express.Router();

router.get("/", getParkingState);
router.post("/barriere", controlBarrier);

export default router;