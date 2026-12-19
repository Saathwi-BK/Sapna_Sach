import type { Prisma } from "@prisma/client";
import { describe, expect, it } from "vitest";
import {
  SharedTableAdapters,
  type SharedTableSqlClient,
} from "../src/repositories/sharedTableAdapters";

class MockReadOnlySqlClient implements SharedTableSqlClient {
  readonly queries: Prisma.Sql[] = [];
  readonly responses: unknown[][] = [];
  queryUnsafe?: <T>(sql: string, params?: unknown[]) => Promise<T[]>;

  async query<T>(statement: Prisma.Sql): Promise<T[]> {
    this.queries.push(statement);
    return (this.responses.shift() ?? []) as T[];
  }
}

describe("shared-table read adapters", () => {
  it("uses parameterized read-only queries for shops, needs, and listings", async () => {
    const client = new MockReadOnlySqlClient();
    const adapters = new SharedTableAdapters(client, async (db, id) => {
      const rows = await db.query<{ phone: string }>("SELECT 1", [id]);
      return rows[0]?.phone ?? null;
    });
    client.queryUnsafe = async <T>() => [{ phone: "+15551234567" }] as T[];
    const injectedId = "user' OR 1=1 --";
    const shopRow = {
      id: "shop-1",
      ownerId: injectedId,
      verificationLevel: 4,
    };
    client.responses.push(
      [shopRow],
      [{ id: "need-1", user_id: injectedId }],
      [{ id: "listing-1", user_id: injectedId }],
    );

    await expect(adapters.findShopByUserId(injectedId)).resolves.toMatchObject({
      id: "shop-1",
      userId: injectedId,
      verificationLevel: 4,
    });
    await expect(adapters.getContactPhone(injectedId)).resolves.toBe(
      "+15551234567",
    );
    await expect(adapters.findNeedById(injectedId)).resolves.toEqual({
      id: "need-1",
      userId: injectedId,
    });
    await expect(adapters.findListingById(injectedId)).resolves.toEqual({
      id: "listing-1",
      userId: injectedId,
    });

    expect(client.queries.every((query) => query.sql.startsWith("SELECT"))).toBe(
      true,
    );
    expect(client.queries.every((query) => query.values.includes(injectedId))).toBe(
      true,
    );
    expect(client.queries[0].sql).toContain('"ownerId"');
    expect(client.queries[0].sql).toContain("deleted");
    expect(client.queries.map((query) => query.sql).join(" ")).toContain(
      "find_needs",
    );
    expect(client.queries.map((query) => query.sql).join(" ")).toContain(
      "find_listings",
    );
  });

  it("returns null for missing shared rows and for missing phone data", async () => {
    const adapters = new SharedTableAdapters(new MockReadOnlySqlClient());
    await expect(adapters.findNeedById("missing")).resolves.toBeNull();
    await expect(adapters.getContactPhone("missing")).resolves.toBeNull();
  });
});

describe("contact phone without Part 2's function", () => {
  it("shares nothing when no lookup is connected or Part 2 returns null", async () => {
    const none = new SharedTableAdapters(new MockReadOnlySqlClient());
    await expect(none.getContactPhone("user-1")).resolves.toBeNull();
    const client = new MockReadOnlySqlClient();
    client.queryUnsafe = async <T>() => [] as T[];
    const optedOut = new SharedTableAdapters(client, async () => null);
    await expect(optedOut.getContactPhone("user-1")).resolves.toBeNull();
  });
});
