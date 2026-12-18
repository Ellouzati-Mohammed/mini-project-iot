
import express from "express";
import cors from "cors";

import { createUserRepository } from "./repositories/userRepository.js";
import { createAuditRepository } from "./repositories/auditRepository.js";

import { createAuthService } from "./services/authService.js";
import { createAuditService } from "./services/auditService.js";
import { createBarrierService } from "./services/barrierService.js";

import { createAuthRoutes } from "./routes/authRoutes.js";
import { createAuditRoutes } from "./routes/auditRoutes.js";
import { createParkingRoutes } from "./routes/parkingRoutes.js";

export function createApp({
  database,
  userRepository: injectedUserRepository,
  auditRepository: injectedAuditRepository,
  state,
  env = process.env,
  publish,
}) {
  const app = express();

  app.use(cors());
  app.use(express.json({ limit: "10kb" }));

  const userRepository = injectedUserRepository ?? createUserRepository(database);
  const auditRepository = injectedAuditRepository ?? createAuditRepository(database);

  const authService = createAuthService(userRepository, {
    secret: env.JWT_SECRET,
    expiresIn: env.JWT_EXPIRES_IN ?? "8h",
  });

  const auditService = createAuditService(auditRepository);
  app.locals.auditService = auditService;

  const barrierService = createBarrierService({
    state,
    auditService,
    publish,
    env,
  });

  app.get("/health", (req, res) => {
    res.json({ status: "ok" });
  });

  app.use("/api/auth", createAuthRoutes({
    authService,
    auditService,
  }));

  app.use("/api/audit", createAuditRoutes({
    auditService,
    authService,
  }));

  app.use("/api/parking", createParkingRoutes({
    state,
    barrierService,
    authService,
  }));

  return {
    app,
    authService,
    auditService,
    barrierService,
  };
}
