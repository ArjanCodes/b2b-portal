import { PrismaClient } from "@prisma/client";
import { environment } from "@/config";

/**
 * Global Prisma Client Pattern
 *
 * This pattern is used to prevent multiple Prisma Client instances from being created
 * during hot-reload in development. Without this, each hot-reload would create a new
 * PrismaClient instance, eventually exhausting the database connection pool.
 *
 * How it works:
 * 1. In development: Cache the PrismaClient on the global object, which persists
 *    across hot-reloads
 * 2. In production: Create a single PrismaClient instance (no caching needed since
 *    there's no hot-reload)
 *
 * This is a recommended pattern from the Prisma documentation:
 * https://www.prisma.io/docs/guides/other/troubleshooting-orm/help-articles/nextjs-prisma-client-dev-practices
 *
 * @see https://www.prisma.io/docs/guides/other/troubleshooting-orm/help-articles/nextjs-prisma-client-dev-practices
 */
const globalForPrisma = global as unknown as { prisma: PrismaClient };

const db = globalForPrisma.prisma || new PrismaClient();

// Cache Prisma Client in development to prevent connection pool exhaustion during hot-reload
if (environment === "development") globalForPrisma.prisma = db;

export default db;
