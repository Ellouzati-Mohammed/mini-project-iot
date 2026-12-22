import express from "express";
import { rateLimit } from "express-rate-limit";

export function createAuthRoutes({ authService, recorder, authenticate }) {
  const router = express.Router();

  function record(req, actor, eventType, result, reason) {
    recorder.audit({
      actor,
      eventType,
      action: "login",
      result,
      reason,
      source: "Mobile",
      objectType: "client_mobile",
      ipAddress: req.ip,
    });
  }

  const loginRateLimit = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    handler(req, res) {
      record(req, undefined, "ERREUR", "RATE_LIMITED", "too_many_login_attempts");
      res.status(429).json({
        error: { code: "RATE_LIMITED", message: "Too many login attempts. Try again later." },
      });
    },
  });

  router.post("/login", loginRateLimit, async (req, res) => {
    const username = typeof req.body?.username === "string" ? req.body.username : "";
    const password = typeof req.body?.password === "string" ? req.body.password : "";
    const result = username && password ? await authService.login(username, password) : null;

    if (!result) {
      record(req, username ? { username: username.slice(0, 100) } : undefined,
        "ERREUR", "DENIED", "invalid_credentials");
      return res.status(401).json({
        error: { code: "INVALID_CREDENTIALS", message: "Username or password is incorrect." },
      });
    }

    record(req, result.user, "CONNEXION", "OK");
    return res.json(result);
  });

  router.get("/me", authenticate, (req, res) => {
    res.json({ user: req.user });
  });

  return router;
}
