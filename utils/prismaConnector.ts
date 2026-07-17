import { PrismaClient, type Prisma } from "../generated/prisma/client.js";
import { PrismaPg } from "@prisma/adapter-pg";
import pg from "pg";
import { env } from "./env.js";

let prismaClient: PrismaClient | undefined;

export function getPrisma(): PrismaClient {
  if (!prismaClient) {
    const pool = new pg.Pool({ connectionString: env.DATABASE_URL });
    const adapter = new PrismaPg(pool);
    prismaClient = new PrismaClient({ adapter });
  }
  return prismaClient;
}

export function withAdvisoryLock<T>(
  key: string,
  operation: (tx: Prisma.TransactionClient) => Promise<T>,
) {
  return getPrisma().$transaction(
    async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${key}))`;
      return operation(tx);
    },
    { maxWait: 10_000, timeout: 300_000 },
  );
}
