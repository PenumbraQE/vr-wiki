import { Pool, neonConfig } from '@neondatabase/serverless';
import { drizzle } from 'drizzle-orm/neon-serverless';
import { drizzle as drizzleBetter } from 'drizzle-orm/better-sqlite3';
import Database from 'better-sqlite3';
import ws from "ws";
import * as schema from "@shared/schema";

neonConfig.webSocketConstructor = ws;

// For development, use SQLite if no DATABASE_URL is provided
let db: any;
let pool: Pool | undefined;

if (!process.env.DATABASE_URL) {
  console.log("No DATABASE_URL found, using SQLite for development");
  const sqlite = new Database('./dev.db');
  db = drizzleBetter(sqlite, { schema });
} else {
  pool = new Pool({ connectionString: process.env.DATABASE_URL });
  db = drizzle({ client: pool, schema });
}

export { db, pool };