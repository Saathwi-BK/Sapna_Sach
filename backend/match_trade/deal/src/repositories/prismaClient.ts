import { PrismaClient } from "@prisma/client";

export const prismaClient = new PrismaClient();

export async function checkDatabaseReady(): Promise<void> {
  await prismaClient.$queryRaw`SELECT 1`;
}

export async function disconnectPrismaClient(): Promise<void> {
  await prismaClient.$disconnect();
}
