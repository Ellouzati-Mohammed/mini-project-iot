import express from "express";
import { createAuditController } from "../controllers/auditController.js";
import { createAuthenticate } from "../middleware/authenticate.js";
import { authorize } from "../middleware/authorize.js";

export function createAuditRoutes({ auditService, authService }) {
  const router = express.Router();
  router.get(
    "/",
    createAuthenticate(authService),
    authorize("ADMIN"),
    createAuditController(auditService).getAuditLogs,
  );
  return router;
}
