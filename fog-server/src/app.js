import express from "express";
import cors from "cors";
import { createAuditRepository } from "./repositories/auditRepository.js";
import { createUserRepository } from "./repositories/userRepository.js";
import { createAuditService } from "./services/auditService.js";
import { createAuthService } from "./services/authService.js";
import { createBarrierService } from "./services/barrierService.js";
import { createAuditRoutes } from "./routes/auditRoutes.js";
import { createAuthRoutes } from "./routes/authRoutes.js";
import { createParkingRoutes } from "./routes/parkingRoutes.js";
import { errorHandler } from "./middleware/errorHandler.js";

export function createApp({ database, state, env = process.env, publish }) {
  const auditService = createAuditService(createAuditRepository(database));
  const authService = createAuthService(createUserRepository(database), {
    secret: env.JWT_SECRET,
    expiresIn: env.JWT_EXPIRES_IN ?? "8h",
  });
  const barrierService = createBarrierService({
    state,
    auditService,
    publish,
    env,
  });
  const app = express();

  app.locals.auditService = auditService;
  app.use(cors());
  app.use(express.json({ limit: "16kb" }));
  app.get("/health", (req, res) => res.json({ status: "ok" }));
  app.use("/api/auth", createAuthRoutes({ authService, auditService }));
  app.use(
    "/api/parking",
    createParkingRoutes({ state, barrierService, authService }),
  );
  app.use("/api/audit", createAuditRoutes({ auditService, authService }));
  app.use((req, res) => {
    res.status(404).json({
      error: { code: "NOT_FOUND", message: "The requested resource was not found." },
    });
  });
  app.use(errorHandler);

  return { app, authService, barrierService, auditService };
}
