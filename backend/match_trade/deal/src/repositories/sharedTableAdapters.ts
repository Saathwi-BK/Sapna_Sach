import { Prisma, PrismaClient } from "@prisma/client";
import {
  parseVerificationLevel,
  type VerificationLevel,
} from "../services/verification";

export interface SharedTableSqlClient {
  query<T>(statement: Prisma.Sql): Promise<T[]>;
}

export interface SharedShop {
  id: string;
  userId: string;
  verificationLevel: VerificationLevel | null;
  contactPhone: string | null;
}

export interface SharedNeed {
  id: string;
  userId: string;
}

export interface SharedListing {
  id: string;
  userId: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function mapShop(value: unknown): SharedShop {
  if (
    !isRecord(value) ||
    typeof value.id !== "string" ||
    typeof value.user_id !== "string" ||
    !isValidVerificationValue(value.verification_level) ||
    (value.contact_phone !== null && typeof value.contact_phone !== "string")
  ) {
    throw new Error("Shared shops row has an invalid shape");
  }
  return {
    id: value.id,
    userId: value.user_id,
    verificationLevel: parseVerificationLevel(value.verification_level),
    contactPhone: value.contact_phone,
  };
}

function mapOwnedRow(value: unknown): SharedNeed | SharedListing {
  if (
    !isRecord(value) ||
    typeof value.id !== "string" ||
    typeof value.user_id !== "string"
  ) {
    throw new Error("Shared table row has an invalid shape");
  }
  return { id: value.id, userId: value.user_id };
}

// verification_level is a whole number from 0 to 4 (null when not set).
// Postgres may return it as a number, a bigint or text, so all three are read.
function isValidVerificationValue(value: unknown): boolean {
  return value === null || parseVerificationLevel(value) !== null;
}

function mapVerificationLevel(value: unknown): VerificationLevel | null {
  if (!isRecord(value) || !isValidVerificationValue(value.verification_level)) {
    throw new Error("Shared shop verification row has an invalid shape");
  }
  return parseVerificationLevel(value.verification_level);
}

export class SharedTableAdapters {
  constructor(private readonly client: SharedTableSqlClient) {}

  async findShopByUserId(userId: string): Promise<SharedShop | null> {
    const rows = await this.client.query<unknown>(
      Prisma.sql`SELECT id, user_id, verification_level, contact_phone FROM shops WHERE user_id = ${userId} LIMIT 1`,
    );
    return rows[0] === undefined ? null : mapShop(rows[0]);
  }

  async findNeedById(needId: string): Promise<SharedNeed | null> {
    const rows = await this.client.query<unknown>(
      Prisma.sql`SELECT id, user_id FROM find_needs WHERE id = ${needId} LIMIT 1`,
    );
    return rows[0] === undefined ? null : mapOwnedRow(rows[0]);
  }

  async findListingById(listingId: string): Promise<SharedListing | null> {
    const rows = await this.client.query<unknown>(
      Prisma.sql`SELECT id, user_id FROM find_listings WHERE id = ${listingId} LIMIT 1`,
    );
    return rows[0] === undefined ? null : mapOwnedRow(rows[0]);
  }

  // Returns null when the shop is missing, deleted, or has no opted-in phone.
  // Callers must then share nothing and must not fail.
  async getContactPhone(userId: string): Promise<string | null> {
    const shop = await this.findShopByUserId(userId);
    const phone = shop?.contactPhone?.trim();
    return phone ? phone : null;
  }

  async getVerificationLevel(shopId: string): Promise<VerificationLevel | null> {
    const rows = await this.client.query<unknown>(
      Prisma.sql`SELECT verification_level FROM shops WHERE id = ${shopId} LIMIT 1`,
    );
    return rows[0] === undefined ? null : mapVerificationLevel(rows[0]);
  }
}

class PrismaSharedTableSqlClient implements SharedTableSqlClient {
  constructor(private readonly prisma: PrismaClient) {}

  query<T>(statement: Prisma.Sql): Promise<T[]> {
    return this.prisma.$queryRaw<T[]>(statement);
  }
}

export function createSharedTableAdaptersFromEnv(
  prisma: PrismaClient,
): SharedTableAdapters | undefined {
  if (process.env.USE_SHARED_TABLES?.toLowerCase() !== "true") {
    return undefined;
  }
  return new SharedTableAdapters(new PrismaSharedTableSqlClient(prisma));
}
