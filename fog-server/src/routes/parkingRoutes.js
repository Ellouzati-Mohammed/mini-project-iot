import express from "express";
import { createParkingController } from "../controllers/parkingController.js";
import { createAuthenticate } from "../middleware/authenticate.js";
import { authorize } from "../middleware/authorize.js";

export function createParkingRoutes({ state, barrierService, authService }) {
  const router = express.Router();
  const controller = createParkingController({ state, barrierService });
  const authenticate = createAuthenticate(authService);

  router.get("/", authenticate, controller.getParkingState);
  router.post("/barriere", authenticate, authorize("ADMIN"), controller.controlBarrier);

  return router;
}