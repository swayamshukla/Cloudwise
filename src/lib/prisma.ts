import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

export function isDatabaseConfigured(): boolean {
  const url = process.env.DATABASE_URL;
  return typeof url === "string" && url.trim().length > 0;
}

export function getPrismaClient(): PrismaClient {
  if (!globalForPrisma.prisma) {
    globalForPrisma.prisma = new PrismaClient({
      log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
    });
  }
  return globalForPrisma.prisma;
}

export interface ClassifiedDbError {
  status: number;
  code: string;
  message: string;
}

/**
 * Classifies Prisma/PostgreSQL errors into safe, user-friendly HTTP responses
 * without ever leaking connection strings, credentials, or stack traces.
 */
export function classifyDatabaseError(error: unknown): ClassifiedDbError {
  if (!isDatabaseConfigured()) {
    return {
      status: 503,
      code: "DB_NOT_CONFIGURED",
      message:
        "Database is not configured. Set DATABASE_URL in your environment (see .env.example) to connect Neon PostgreSQL.",
    };
  }

  const errObj = error as { code?: string; name?: string; message?: string } | null;
  const code = errObj?.code ?? "";
  const msg = (errObj?.message ?? "").toLowerCase();

  if (code === "P2025") {
    return {
      status: 404,
      code: "NOT_FOUND",
      message: "The requested scenario was not found or has been deleted.",
    };
  }

  if (code === "P2002") {
    return {
      status: 409,
      code: "CONFLICT",
      message: "A scenario with that unique identifier already exists.",
    };
  }

  if (code === "P2003" || code === "P2023") {
    return {
      status: 400,
      code: "INVALID_ID",
      message: "Invalid scenario identifier provided.",
    };
  }

  if (
    code === "P1001" ||
    code === "P1002" ||
    code === "P1003" ||
    code === "P1017" ||
    code === "P2024" ||
    msg.includes("can't reach database") ||
    msg.includes("connection") ||
    msg.includes("timeout") ||
    msg.includes("econnrefused") ||
    msg.includes("neon")
  ) {
    return {
      status: 503,
      code: "DB_UNAVAILABLE",
      message:
        "Unable to reach the Neon PostgreSQL database right now. If the free-tier database was idle and scaled to zero, please wait a few seconds and retry.",
    };
  }

  if (code === "P2021" || msg.includes("does not exist")) {
    return {
      status: 503,
      code: "DB_SCHEMA_MISSING",
      message:
        "Database tables have not been created yet. Run `npx prisma db push` against your Neon PostgreSQL database.",
    };
  }

  return {
    status: 500,
    code: "DB_ERROR",
    message: "An unexpected database error occurred. Please try again shortly.",
  };
}
