import type { Prisma } from "@prisma/client";
import { describe, expect, it } from "vitest";
import {
  SharedTableAdapters,
  type SharedTableSqlClient,
} from "../src/repositories/sharedTableAdapters";

class MockReadOnlySqlClient implements SharedTableSqlClient {
  readonly queries: Prisma.Sql[] = [];
  readonly responses: unknown[][] = [];

  async query<T>(statement: Prisma.Sql): Promise<T[]> {
    this.queries.push(statement);
    return (this.responses.shift() ?? []) as T[];
  }
}

describe("shared-table read adapters", () => {
  it("uses parameterized read-only queries for shops, needs, and listings", async () => {
    const client = new MockReadOnlySqlClient();
    const adapters = new SharedTableAdapters(client);
    const injectedId = "user' OR 1=1 --";
    const shopRow = {
      id: "shop-1",
      user_id: injectedId,
      verification_level: "VERIFIED",
      contact_phone: "+15551234567",
    };
    client.responses.push(
      [shopRow],
      [shopRow],
      [{ id: "need-1", user_id: injectedId }],
      [{ id: "listing-1", user_id: injectedId }],
    );

    await expect(adapters.findShopByUserId(injectedId)).resolves.toMatchObject({
      id: "shop-1",
      userId: injectedId,
      verificationLevel: "VERIFIED",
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
    expect(client.queries.map((query) => query.sql).join(" ")).toContain(
      "find_needs",
    );
    expect(client.queries.map((query) => query.sql).join(" ")).toContain(
      "find_listings",
    );
  });

  it("returns null for missing shared rows and errors for missing phone data", async () => {
    const adapters = new SharedTableAdapters(new MockReadOnlySqlClient());
    await expect(adapters.findNeedById("missing")).resolves.toBeNull();
    await expect(adapters.getContactPhone("missing")).rejects.toThrow(
      "Shared contact phone is unavailable",
    );
  });
});
