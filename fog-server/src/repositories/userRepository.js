
export function createUserRepository(database) {
  return {
    async findByUsername(username) {
      const [rows] = await database.execute(
        `SELECT
          id,
          username,
          password_hash AS passwordHash,
          role
         FROM users
         WHERE username = ?`,
        [username]
      );

      return rows[0] ?? null;
    },
  };
}
