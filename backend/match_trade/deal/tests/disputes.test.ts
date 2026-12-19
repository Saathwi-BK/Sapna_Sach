import { describe, expect, it } from "vitest";
import request from "supertest";
import { createApp } from "../src/app";
import {
  createDisputeService,
  suggestSolution,
  type DisputeMessageRecord,
  type DisputeRecord,
  type DisputeRepository,
  type DisputeStatus,
} from "../src/services/disputeService";

class InMemoryDisputeRepository implements DisputeRepository {
  readonly disputes = new Map<string, DisputeRecord>();
  readonly messages = new Map<string, DisputeMessageRecord>();

  async findDealParticipants(dealId: string) {
    return dealId === "00000000-0000-4000-8000-000000000001"
      ? { buyerUserId: "buyer-1", sellerUserId: "seller-1" }
      : null;
  }

  async createDispute(input: Omit<DisputeRecord, "id" | "status" | "createdAt" | "updatedAt">) {
    const now = new Date();
    const dispute: DisputeRecord = {
      ...input,
      id: "00000000-0002-4000-8000-000000000001",
      status: "OPEN",
      createdAt: now,
      updatedAt: now,
    };
    this.disputes.set(dispute.id, dispute);
    return dispute;
  }

  async findDisputeByIdempotencyKey(userId: string, key: string) {
    return [...this.disputes.values()].find(
      (dispute) => dispute.openedByUserId === userId && dispute.idempotencyKey === key,
    ) ?? null;
  }

  async findDispute(id: string) {
    return this.disputes.get(id) ?? null;
  }

  async listMessages(disputeId: string, limit: number, cursor?: string) {
    const all = [...this.messages.values()].filter((item) => item.disputeId === disputeId);
    const start = cursor ? all.findIndex((item) => item.id === cursor) + 1 : 0;
    const items = all.slice(start, start + limit + 1);
    return { items: items.slice(0, limit), hasMore: items.length > limit };
  }

  async findMessageByIdempotencyKey(disputeId: string, userId: string, key: string) {
    return [...this.messages.values()].find(
      (message) =>
        message.disputeId === disputeId &&
        message.senderUserId === userId &&
        message.idempotencyKey === key,
    ) ?? null;
  }

  async createMessage(input: Omit<DisputeMessageRecord, "id" | "createdAt">) {
    const message = {
      ...input,
      id: `00000000-0003-4000-8000-${String(this.messages.size + 1).padStart(12, "0")}`,
      createdAt: new Date(),
    };
    this.messages.set(message.id, message);
    return message;
  }

  async updateStatus(id: string, status: DisputeStatus) {
    const dispute = this.disputes.get(id);
    if (!dispute) return null;
    dispute.status = status;
    return dispute;
  }
}

describe("suggestSolution", () => {
  it("offers practical resolution steps without payment suggestions", () => {
    const options = suggestSolution(["The finished item differs from the agreed size"]);
    expect(options).toEqual(
      expect.arrayContaining([
        "talk_it_through",
        "adjust_the_order",
        "replace_or_redo_the_work",
        "cancel_the_deal",
        "escalate_to_admin",
      ]),
    );
    expect(options.join(" ")).not.toMatch(/refund|transfer|payment/i);
  });

  it("suggests escalation when the history is empty or unclear", () => {
    expect(suggestSolution([])).toContain("escalate_to_admin");
  });

  it("limits dispute reads to deal parties and allows admin resolution", async () => {
    const repository = new InMemoryDisputeRepository();
    const app = createApp(
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      createDisputeService(repository),
    );
    const created = await request(app)
      .post("/api/trade/deal/disputes")
      .set("Authorization", "Bearer buyer-1:buyer")
      .set("Idempotency-Key", "dispute-1")
      .send({
        dealId: "00000000-0000-4000-8000-000000000001",
        reason: "The delivered work is damaged",
      });
    expect(created.status).toBe(201);

    const message = await request(app)
      .post(`/api/trade/deal/disputes/${created.body.id}/messages`)
      .set("Authorization", "Bearer seller-1:seller")
      .set("Idempotency-Key", "dispute-message-1")
      .send({ text: "I can replace the damaged item" });
    expect(message.status).toBe(201);

    const denied = await request(app)
      .get(`/api/trade/deal/disputes/${created.body.id}`)
      .set("Authorization", "Bearer outsider:buyer");
    expect(denied.status).toBe(403);

    const visibleToAdmin = await request(app)
      .get(`/api/trade/deal/disputes/${created.body.id}`)
      .set("Authorization", "Bearer admin-1:admin");
    expect(visibleToAdmin.status).toBe(200);
    expect(visibleToAdmin.body.suggestedSolutions).toContain(
      "replace_or_redo_the_work",
    );

    const resolved = await request(app)
      .patch(`/api/trade/deal/admin/disputes/${created.body.id}`)
      .set("Authorization", "Bearer admin-1:admin")
      .send({ status: "RESOLVED" });
    expect(resolved.status).toBe(200);
    expect(resolved.body.status).toBe("RESOLVED");
  });
});
