import { defineConfig } from "drizzle-kit";

const databaseUrl = process.env.DATABASE_URL;

export default defineConfig(
  !databaseUrl
    ? {
        // SQLite for development
        out: "./migrations",
        schema: "./shared/schema.ts",
        dialect: "sqlite",
        dbCredentials: {
          url: "./dev.db",
        },
      }
    : {
        // PostgreSQL for production
        out: "./migrations",
        schema: "./shared/schema.ts",
        dialect: "postgresql",
        dbCredentials: {
          url: databaseUrl,
        },
      }
);
