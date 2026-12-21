import "server-only";
import postgres from "postgres";

const globalForPostgres = globalThis as typeof globalThis & {
  paisaPilotSql?: ReturnType<typeof postgres>;
};

export function getDatabase() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL is not configured.");
  }

  if (!globalForPostgres.paisaPilotSql) {
    globalForPostgres.paisaPilotSql = postgres(connectionString, {
      max: 10,
      idle_timeout: 20,
      connect_timeout: 10,
      ssl: process.env.NODE_ENV === "production" ? "require" : false,
    });
  }

  return globalForPostgres.paisaPilotSql;
}
