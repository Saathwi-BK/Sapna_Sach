import { Prisma, PrismaClient } from "@prisma/client";
import { partTwoContactPhone } from "./part2Contact";
import {
  parseVerificationLevel,
  type VerificationLevel,
} from "../services/verification";

export interface SharedTableSqlClient {
  query<T>(statement: Prisma.Sql): Promise<T[]>;
  /** Plain-SQL form, used only to hand Part 2's own functions a `db`. */
  queryUnsafe?<T>(sql: string, params?: unknown[]): Promise<T[]>;
}

/** Part 2's `getContactPhone(db, userId)` from backend/shared/src/contact.ts. */
export type PartTwoDb = { query<T = any>(sql: string, params?: unknown[]): Promise<T[]> };
export type ContactPhoneLookup = (
  db: PartTwoDb,
  userId: string,
) => Promise<string | null>;

export interface SharedShop {
  id: string;
  userId: string;
  verificationLevel: VerificationLevel | null;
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
    typeof value.ownerId !== "string" ||
    !isValidVerificationValue(value.verificationLevel)
  ) {
    throw new Error("Shared shops row has an invalid shape");
  }
  return {
    id: value.id,
    userId: value.ownerId,
    verificationLevel: parseVerificationLevel(value.verificationLevel),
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

// "verificationLevel" is a whole number from 0 to 4 (null when not set).
// Postgres may return it as a number, a bigint or text, so all three are read.
function isValidVerificationValue(value: unknown): boolean {
  return value === null || parseVerificationLevel(value) !== null;
}

function mapVerificationLevel(value: unknown): VerificationLevel | null {
  if (!isRecord(value) || !isValidVerificationValue(value.verificationLevel)) {
    throw new Error("Shared shop verification row has an invalid shape");
  }
  return parseVerificationLevel(value.verificationLevel);
}

// Part 2 and Half A ids are uuid columns; Prisma sends values as text, and
// Postgres has no uuid = text operator. Every id comparison is done as text.
export class SharedTableAdapters {
  // The phone comes only from Part 2's getContactPhone, passed in as
  // `phoneLookup`. Without it (or without queryUnsafe) no phone is ever shared.
  constructor(
    private readonly client: SharedTableSqlClient,
    private readonly phoneLookup?: ContactPhoneLookup,
  ) {}

  async findShopByUserId(userId: string): Promise<SharedShop | null> {
    const rows = await this.client.query<unknown>(
      Prisma.sql`SELECT id::text AS id, "ownerId"::text AS "ownerId", "verificationLevel" FROM shops WHERE "ownerId"::text = ${userId} AND status IS DISTINCT FROM 'deleted' LIMIT 1`,
    );
    return rows[0] === undefined ? null : mapShop(rows[0]);
  }

  async findNeedById(needId: string): Promise<SharedNeed | null> {
    const rows = await this.client.query<unknown>(
      Prisma.sql`SELECT id::text AS id, user_id FROM find_needs WHERE id::text = ${needId} LIMIT 1`,
    );
    return rows[0] === undefined ? null : mapOwnedRow(rows[0]);
  }

  async findListingById(listingId: string): Promise<SharedListing | null> {
    const rows = await this.client.query<unknown>(
      Prisma.sql`SELECT id::text AS id, user_id FROM find_listings WHERE id::text = ${listingId} LIMIT 1`,
    );
    return rows[0] === undefined ? null : mapOwnedRow(rows[0]);
  }

  // Returns null whenever Part 2 says so (owner has not opted in, phone not
  // verified, shop or account deleted). Never cached: the owner can switch
  // sharing off at any time. Callers must then share nothing and not fail.
  async getContactPhone(userId: string): Promise<string | null> {
    const queryUnsafe = this.client.queryUnsafe?.bind(this.client);
    if (!this.phoneLookup || !queryUnsafe) return null;
    const phone = await this.phoneLookup(
      { query: (sql, params) => queryUnsafe(sql, params) },
      userId,
    );
    return phone && phone.trim() ? phone.trim() : null;
  }

  // Half B's "shopId" is the seller's user id (Part 2 allows one shop per user);
  // the real shops.id is accepted too.
  async getVerificationLevel(shopId: string): Promise<VerificationLevel | null> {
    const rows = await this.client.query<unknown>(
      Prisma.sql`SELECT "verificationLevel" FROM shops WHERE (id::text = ${shopId} OR "ownerId"::text = ${shopId}) AND status IS DISTINCT FROM 'deleted' LIMIT 1`,
    );
    return rows[0] === undefined ? null : mapVerificationLevel(rows[0]);
  }
}

class PrismaSharedTableSqlClient implements SharedTableSqlClient {
  constructor(private readonly prisma: PrismaClient) {}

  query<T>(statement: Prisma.Sql): Promise<T[]> {
    return this.prisma.$queryRaw<T[]>(statement);
  }

  queryUnsafe<T>(sql: string, params: unknown[] = []): Promise<T[]> {
    return this.prisma.$queryRawUnsafe<T[]>(sql, ...params);
  }
}

export function createSharedTableAdaptersFromEnv(
  prisma: PrismaClient,
  phoneLookup: ContactPhoneLookup | undefined = partTwoContactPhone,
): SharedTableAdapters | undefined {
  // On in production unless switched off; off elsewhere unless switched on.
  // Without it, shops, requests and phone numbers are never read from the
  // real Part 2 / Half A tables, so a live deployment must have it on.
  const flag = process.env.USE_SHARED_TABLES?.trim().toLowerCase();
  const on = flag ? flag === "true" : process.env.NODE_ENV === "production";
  if (!on) {
    return undefined;
  }
  return new SharedTableAdapters(new PrismaSharedTableSqlClient(prisma), phoneLookup);
}
