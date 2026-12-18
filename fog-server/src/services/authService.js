
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";

export function createAuthService(userRepository, {
  secret = process.env.JWT_SECRET,
  expiresIn = process.env.JWT_EXPIRES_IN ?? "8h",
} = {}) {
  if (!secret || secret.length < 32) {
    throw new Error("JWT_SECRET must be set to a random value of at least 32 characters.");
  }

  return {
    async login(username, password) {
      const user = await userRepository.findByUsername(username);

      if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
        return null;
      }

      const token = jwt.sign(
        { username: user.username, role: user.role },
        secret,
        { subject: String(user.id), expiresIn },
      );

      return {
        token,
        user: {
          id: user.id,
          username: user.username,
          role: user.role,
        },
      };
    },

    verifyToken(token) {
      const payload = jwt.verify(token, secret);

      if (
        typeof payload === "string" ||
        typeof payload.sub !== "string" ||
        !Number.isSafeInteger(Number(payload.sub)) ||
        typeof payload.username !== "string" ||
        !["ADMIN", "CLIENT"].includes(payload.role)
      ) {
        throw new Error("Invalid token claims");
      }

      return {
        id: Number(payload.sub),
        username: payload.username,
        role: payload.role,
      };
    },
  };
}
