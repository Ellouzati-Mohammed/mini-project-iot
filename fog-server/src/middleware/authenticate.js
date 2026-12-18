export function createAuthenticate(authService) {
  return function authenticate(req, res, next) {
    const authorization = req.get("authorization");
    const token = authorization?.startsWith("Bearer ") ? authorization.slice(7) : null;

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
  };
}
