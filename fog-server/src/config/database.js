
import mysql from "mysql2/promise";
import bcrypt from "bcryptjs";
import { readFileSync } from "node:fs";

const schema = readFileSync(
  new URL("../../database/schema.sql", import.meta.url),
  "utf8"
);

export async function createDatabase({
  env = process.env,
} = {}) {
  const connectionOptions = {
    user: env.DB_USER || "root",
    password: env.DB_PASSWORD || "",
    database: env.DB_NAME || "smart_parking",
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
    dateStrings: true,
  };

  if (env.DB_SOCKET_PATH) {
    connectionOptions.socketPath = env.DB_SOCKET_PATH;
  } else {
    connectionOptions.host = env.DB_HOST || "localhost";
    connectionOptions.port = Number(env.DB_PORT || 3306);
  }

  const database = mysql.createPool(connectionOptions);

  // Vérifier la connexion
  await database.query("SELECT 1");

  // Créer les tables et les index
  const statements = schema
    .split(";")
    .map((statement) => statement.trim())
    .filter(Boolean);

  for (const statement of statements) {
    await database.query(statement);
  }

  await seedUsers(database, env);

  return database;
}

async function seedUsers(database, env) {
  const [rows] = await database.query(
    "SELECT COUNT(*) AS count FROM users"
  );

  if (Number(rows[0].count) > 0) return;

  const accounts = [
    {
      username: env.ADMIN_USERNAME,
      password: env.ADMIN_PASSWORD,
      role: "ADMIN",
    },
    {
      username: env.CLIENT_USERNAME,
      password: env.CLIENT_PASSWORD,
      role: "CLIENT",
    },
  ];

  const missing = accounts.filter(
    ({ username, password }) => !username || !password
  );

  if (missing.length > 0) {
    throw new Error(
      "Set ADMIN_USERNAME, ADMIN_PASSWORD, CLIENT_USERNAME, and CLIENT_PASSWORD before the first start."
    );
  }

  const connection = await database.getConnection();

  try {
    await connection.beginTransaction();

    for (const account of accounts) {
      const passwordHash = await bcrypt.hash(account.password, 12);

      await connection.execute(
        `INSERT INTO users (username, password_hash, role)
         VALUES (?, ?, ?)`,
        [account.username, passwordHash, account.role]
      );
    }

    await connection.commit();
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}
