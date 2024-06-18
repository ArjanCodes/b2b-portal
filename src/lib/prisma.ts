import { environment } from "@/config";
import { PrismaClient } from "@prisma/client";

const globalForPrisma = global as unknown as { prisma: PrismaClient };

const prisma = globalForPrisma.prisma || new PrismaClient();

if (environment !== "production") globalForPrisma.prisma = prisma;

export default prisma;
