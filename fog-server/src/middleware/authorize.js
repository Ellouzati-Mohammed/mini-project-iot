export function authorize(...roles) {
  return function authorizeRole(req, res, next) {
    if (!req.user || !roles.includes(req.user.role)) {
      void Promise.resolve(req.app.locals.auditService?.log({
        actor: req.user ?? null,
        eventType: "TENTATIVE",
        action: "authorization",
        result: "DENIED",
        reason: "insufficient_role",
        resource: req.originalUrl,
        ipAddress: req.ip,
      })).catch((error) => console.error("Could not persist authorization audit event:", error));
      return res.status(403).json({
        error: { code: "FORBIDDEN", message: "You do not have permission to perform this action." },
      });
    }
    return next();
  };
}
