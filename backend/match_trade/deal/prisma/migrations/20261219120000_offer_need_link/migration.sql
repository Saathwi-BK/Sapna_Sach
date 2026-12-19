-- Links an offer to the buyer's request on Half A's Wanted board (find_needs.id),
-- so Half A can mark that request as closed once the offer becomes a deal.
ALTER TABLE "deal_offers" ADD COLUMN "need_id" UUID;
CREATE INDEX "deal_offers_need_id_idx" ON "deal_offers"("need_id");
