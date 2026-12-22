export function createMiddleware({ authService, recorder }) {
  function authenticate(req, res, next) {
    const header = req.get("authorization");
    const token = header?.startsWith("Bearer ") ? header.slice(7) : null;

    if (!token) {
      return res.status(401).json({
        error: { code: "UNAUTHENTICATED", message: "Authentication required." },
      });
    }

    try {
      req.user = authService.verifyToken(token);
      return next();
    } catch {
      return res.status(401).json({
        error: { code: "INVALID_TOKEN", message: "The access token is invalid or expired." },
      });
    }
  }

  function requireAdmin(req, res, next) {
    if (req.user?.role === "ADMIN") return next();

    recorder.audit({
      actor: req.user,
      eventType: "TENTATIVE",
      action: "authorization",
      result: "DENIED",
      reason: "insufficient_role",
      resource: req.originalUrl,
      source: "Mobile",
      objectType: "client_mobile",
      ipAddress: req.ip,
    });
    return res.status(403).json({
      error: { code: "FORBIDDEN", message: "You do not have permission to perform this action." },
    });
  }

  return { authenticate, requireAdmin };
}

export function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);

  const status = Number.isInteger(error.status) ? error.status : 500;
  if (status >= 500) console.error("Request failed:", error);

  return res.status(status).json({
    error: {
      code: status < 500 ? "BAD_REQUEST" : "INTERNAL_ERROR",
      message: status < 500 ? error.message : "An unexpected server error occurred.",
    },
  });
}
