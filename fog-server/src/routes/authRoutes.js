
import express from "express";
import { rateLimit } from "express-rate-limit";
import { createAuthenticate } from "../middleware/authenticate.js";

export function createAuthRoutes({ authService, auditService }) {
  const router = express.Router();

  const loginRateLimit = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: {
      error: {
        code: "RATE_LIMITED",
        message: "Too many login attempts. Try again later.",
      },
    },
  });

  router.post("/login", loginRateLimit, async (req, res) => {
    const username =
      typeof req.body?.username === "string" ? req.body.username : "";

    const password =
      typeof req.body?.password === "string" ? req.body.password : "";

    const result =
      username && password
        ? await authService.login(username, password)
        : null;

    await auditService.log({
      actor: result?.user ?? (username ? { username } : null),
      eventType: "AUTH",
      action: "login",
      result: result ? "SUCCESS" : "DENIED",
      reason: result ? null : "invalid_credentials",
      ipAddress: req.ip,
    });

    if (!result) {
      return res.status(401).json({
        error: {
          code: "INVALID_CREDENTIALS",
          message: "Username or password is incorrect.",
        },
      });
    }

    return res.json(result);
  });

  router.get("/me", createAuthenticate(authService), (req, res) => {
    res.json({ user: req.user });
  });

  return router;
}
