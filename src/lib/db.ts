import { PrismaClient } from "@prisma/client";
import { environment } from "@/config";

// Cache PrismaClient on global in dev so hot-reloads do not exhaust connections:
// https://www.prisma.io/docs/guides/other/troubleshooting-orm/help-articles/nextjs-prisma-client-dev-practices
const globalForPrisma = global as unknown as { prisma: PrismaClient };

const db = globalForPrisma.prisma || new PrismaClient();

if (environment === "development") globalForPrisma.prisma = db;

export default db;
