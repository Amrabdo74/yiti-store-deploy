import { PrismaClient } from "@prisma/client";

/**
 * Prisma client singleton, created lazily.
 *
 * The client is not constructed while the module is imported, so a missing
 * DATABASE_URL fails the query — where the caller can catch it — instead of
 * stopping the whole API from booting. The proxy also keeps a single pool when
 * the process reloads.
 */
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

function createClient(): PrismaClient {
  if (!process.env.DATABASE_URL) {
    throw new Error(
      "DATABASE_URL is not set: this environment has no store database configured.",
    );
  }
  // No query or row logging: this database holds real customer data, and
  // Prisma's error output can include the values it tried to write.
  return new PrismaClient({ log: [] });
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
