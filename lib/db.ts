import { PrismaClient } from "@prisma/client";

/**
 * Prisma client singleton.
 *
 * Next.js re-evaluates modules on every hot reload in development, so a new
 * client per reload would exhaust database connections. In production the
 * module is evaluated once per server instance.
 */
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const db =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = db;
}
