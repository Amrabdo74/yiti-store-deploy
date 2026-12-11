import { PrismaClient } from "@prisma/client";
import { databaseUrl } from "./database-url";

/**
 * Prisma client singleton, created lazily.
 *
 * The client is not constructed while the module is imported, so a missing
 * database configuration fails the query — where the caller can catch it and
 * answer 502 — instead of stopping the whole API from booting. The proxy also
 * keeps a single pool when the process reloads.
 */
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

function createClient(): PrismaClient {
  const url = databaseUrl();
  if (!url) {
    throw new Error(
      "No store database configured: set DATABASE_URL, or DB_HOST + DB_NAME + DB_USER.",
    );
  }

  // Prisma's datasource reads DATABASE_URL from the environment; when the
  // connection was assembled from the separate variables, hand it over both
  // ways so every Prisma path sees the same database.
  if (!process.env.DATABASE_URL) process.env.DATABASE_URL = url;

  // No query or row logging: this database holds real customer data, and
  // Prisma's error output can include the values it tried to write.
  return new PrismaClient({ log: [], datasourceUrl: url });
}

function getClient(): PrismaClient {
  if (!globalForPrisma.prisma) {
    globalForPrisma.prisma = createClient();
  }
  return globalForPrisma.prisma;
}

export const db = new Proxy({} as PrismaClient, {
  get(_target, property, receiver) {
    const value = Reflect.get(getClient(), property, receiver);
    return typeof value === "function" ? value.bind(getClient()) : value;
  },
});
