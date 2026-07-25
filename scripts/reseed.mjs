// Wipes and reloads the demo dataset. Run with: npm run reseed
// Requires DATABASE_URL in .env.local (direct Postgres connection string,
// not the Supabase URL/anon/service-role keys — those go through the REST
// API, and this script needs to run raw SQL including a do $$ ... $$ block).
import { readFileSync } from "fs";
import { Client } from "pg";
import { config } from "dotenv";

config({ path: ".env.local" });

if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL is not set in .env.local — see supabase/.temp/pooler-url for the host/user, append your DB password.");
  process.exit(1);
}

const client = new Client({ connectionString: process.env.DATABASE_URL });

async function run(label, path) {
  const sql = readFileSync(path, "utf8");
  await client.query(sql);
  console.log(`ran ${label}`);
}

await client.connect();
try {
  await run("truncate.sql", "supabase/truncate.sql");
  await run("seed.sql", "supabase/seed.sql");
  console.log("reseed complete");
} finally {
  await client.end();
}
