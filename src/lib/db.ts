import { environment } from "@/config";
import { PrismaClient } from "@prisma/client";

const globalForPrisma = global as unknown as { prisma: PrismaClient };

const db = globalForPrisma.prisma || new PrismaClient();

if (environment === "development") globalForPrisma.prisma = db;

export default db;
