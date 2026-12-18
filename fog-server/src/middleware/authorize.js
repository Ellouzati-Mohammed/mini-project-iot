export function authorize(...roles) {
  return function authorizeRole(req, res, next) {
    if (!req.user || !roles.includes(req.user.role)) {
      req.app.locals.auditService?.log({
        actor: req.user ?? null,
        eventType: "TENTATIVE",
        action: "authorization",
        result: "DENIED",
        reason: "insufficient_role",
        resource: req.originalUrl,
        ipAddress: req.ip,
      });
      return res.status(403).json({
        error: { code: "FORBIDDEN", message: "You do not have permission to perform this action." },
      });
    }
    return next();
  };
}
