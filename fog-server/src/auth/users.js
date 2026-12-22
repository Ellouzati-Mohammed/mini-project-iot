import bcrypt from "bcryptjs";

// The two accounts come from .env; only their hashes are kept in memory.
export function createUserStore(accounts, { rounds = 10 } = {}) {
  const users = new Map(
    accounts.map(({ id, username, password, role }) => [
      username,
      { id, username, role, passwordHash: bcrypt.hashSync(password, rounds) },
    ]),
  );

  return { findByUsername: (username) => users.get(username) ?? null };
}
