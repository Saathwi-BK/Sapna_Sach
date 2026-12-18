import { Prisma, PrismaClient } from "@prisma/client";

export interface SharedTableSqlClient {
  query<T>(statement: Prisma.Sql): Promise<T[]>;
}

export interface SharedShop {
  id: string;
  userId: string;
  verificationLevel: string | null;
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
    (value.verification_level !== null &&
      typeof value.verification_level !== "string") ||
    (value.contact_phone !== null && typeof value.contact_phone !== "string")
  ) {
    throw new Error("Shared shops row has an invalid shape");
  }
  return {
    id: value.id,
    userId: value.user_id,
    verificationLevel: value.verification_level,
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

function mapVerificationLevel(value: unknown): string | null {
  if (
    !isRecord(value) ||
    (value.verification_level !== null &&
      typeof value.verification_level !== "string")
  ) {
    throw new Error("Shared shop verification row has an invalid shape");
  }
  return value.verification_level;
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

  async getContactPhone(userId: string): Promise<string> {
    const shop = await this.findShopByUserId(userId);
    if (!shop?.contactPhone) {
      throw new Error("Shared contact phone is unavailable");
    }
    return shop.contactPhone;
  }

  async getVerificationLevel(shopId: string): Promise<string | null> {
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
