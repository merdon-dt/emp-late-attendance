import "temporal-polyfill/global";
import "dotenv/config";

import { Pool } from "pg";
import postgres from "@prisma/orm-postgres/runtime";
import type { Contract } from "../prisma/contract.d";
import contractJson from "../prisma/contract.json" with { type: "json" };

function createPool() {
  const pool = new Pool({
    connectionString: process.env["DATABASE_URL"]!,
    max: 10,
    connectionTimeoutMillis: 60_000,
    idleTimeoutMillis: 20_000,
    keepAlive: true,
    keepAliveInitialDelayMillis: 10_000,
  });

  // Prevent unhandled error crashes if an idle Neon/PgBouncer socket closes
  pool.on("error", (err) => {
    console.warn("[pg.Pool] Idle client error:", err.message);
  });

  return pool;
}

function createDbClient(pool: Pool) {
  return postgres<Contract>({
    contractJson,
    pg: pool,
  });
}

const globalForDb = globalThis as unknown as {
  __pgPool?: Pool;
  __prismaDb?: ReturnType<typeof createDbClient>;
};

const pool = (globalForDb.__pgPool ??= createPool());
export const db = (globalForDb.__prismaDb ??= createDbClient(pool));

export async function withDbRetry<T>(
  operation: () => Promise<T>,
  retries = 2,
): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await operation();
    } catch (error) {
      lastError = error;
      const isTransient =
        typeof error === "object" &&
        error !== null &&
        (("transient" in error &&
          (error as { transient?: boolean }).transient === true) ||
          ("kind" in error &&
            (error as { kind?: string }).kind === "sql_connection"));

      if (!isTransient || attempt === retries) {
        throw error;
      }

      await new Promise((resolve) => setTimeout(resolve, 500 * (attempt + 1)));
    }
  }
  throw lastError;
}
