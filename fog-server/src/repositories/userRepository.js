export function createUserRepository(database) {
  const findByUsername = database.prepare(
    "SELECT id, username, password_hash AS passwordHash, role FROM users WHERE username = ?",
  );

  return {
    findByUsername(username) {
      return findByUsername.get(username);
    },
  };
}
