import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";
import { config } from "./config.js";

const { Pool } = pg;

export const pool = new Pool({
  connectionString: config.databaseUrl,
});

pool.on("error", (err) => {
  console.error("Unexpected Postgres pool error:", err);
});

const migrationsDir = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  "migrations"
);

/**
 * Apply idempotent SQL migrations and ensure the seed user exists.
 * Safe to call from both API and worker on startup.
 */
export async function migrate() {
  const files = (await fs.readdir(migrationsDir))
    .filter((name) => name.endsWith(".sql"))
    .sort();

  for (const file of files) {
    const sql = await fs.readFile(path.join(migrationsDir, file), "utf8");
    await pool.query(sql);
    console.log(`🗄  Applied migration ${file}`);
  }

  await ensureDefaultUser();
}

export async function ensureDefaultUser() {
  const email = config.defaultUserEmail;
  const name = config.defaultUserName;
  const { rows } = await pool.query(
    `INSERT INTO users (email, name)
     VALUES ($1, $2)
     ON CONFLICT (email) DO UPDATE SET name = COALESCE(EXCLUDED.name, users.name)
     RETURNING id, email, name`,
    [email, name]
  );
  return rows[0];
}

export async function getDefaultUserId() {
  const user = await ensureDefaultUser();
  return user.id;
}
