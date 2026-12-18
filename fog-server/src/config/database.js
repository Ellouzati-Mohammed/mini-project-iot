import Database from "better-sqlite3";
import bcrypt from "bcryptjs";
import { mkdirSync, readFileSync } from "node:fs";
import { dirname, isAbsolute, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const fogServerDirectory = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const schema = readFileSync(new URL("../../database/schema.sql", import.meta.url), "utf8");

export async function createDatabase({
  filename = process.env.DATABASE_PATH ?? "data/parking.db",
  env = process.env,
} = {}) {
  const resolvedFilename = filename === ":memory:"
    ? filename
    : isAbsolute(filename) ? filename : resolve(fogServerDirectory, filename);
  if (resolvedFilename !== ":memory:") mkdirSync(dirname(resolvedFilename), { recursive: true });

  const database = new Database(resolvedFilename);
  database.pragma("foreign_keys = ON");
  database.exec(schema);
  await seedUsers(database, env);
  return database;
}

async function seedUsers(database, env) {
  const count = database.prepare("SELECT COUNT(*) AS count FROM users").get().count;
  if (count > 0) return;

  const accounts = [
    { username: env.ADMIN_USERNAME, password: env.ADMIN_PASSWORD, role: "ADMIN" },
    { username: env.CLIENT_USERNAME, password: env.CLIENT_PASSWORD, role: "CLIENT" },
  ];
  const missing = accounts.filter(({ username, password }) => !username || !password);

  if (missing.length > 0) {
    throw new Error(
      "Set ADMIN_USERNAME, ADMIN_PASSWORD, CLIENT_USERNAME, and CLIENT_PASSWORD before the first start.",
    );
  }

  const prepared = await Promise.all(
    accounts.map(async (account) => ({
      ...account,
      passwordHash: await bcrypt.hash(account.password, 12),
    })),
  );
  const insert = database.prepare(
    "INSERT INTO users (username, password_hash, role) VALUES (@username, @passwordHash, @role)",
  );

  database.transaction(() => {
    for (const account of prepared) insert.run(account);
  })();
}
