import { PrismaClient } from '@prisma/client';
import { pooledDatabaseUrl } from './databaseUrl';

// Kept on globalThis so that pages and API routes in one server, and hot reloads in
// development, share one client and its connections.
const globalForPrisma = globalThis as unknown as { prisma: PrismaClient | undefined };

export const prisma: PrismaClient = globalForPrisma.prisma ??= new PrismaClient({
  log: process.env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'],
  datasourceUrl: pooledDatabaseUrl(process.env.DATABASE_URL),
});
