-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "deal_offer_status" AS ENUM ('PENDING', 'ACCEPTED', 'REJECTED');

-- CreateEnum
CREATE TYPE "deal_notification_type" AS ENUM ('NEW_OFFER', 'OFFER_ACCEPTED', 'OFFER_REJECTED', 'NEW_MESSAGE', 'REVIEW_RECEIVED', 'DEAL_FOLLOW_UP');

-- CreateEnum
CREATE TYPE "deal_risk_level" AS ENUM ('LOW', 'MEDIUM', 'HIGH');

-- CreateEnum
CREATE TYPE "deal_report_status" AS ENUM ('OPEN', 'IN_REVIEW', 'RESOLVED', 'REJECTED');

-- CreateEnum
CREATE TYPE "deal_dispute_status" AS ENUM ('OPEN', 'IN_REVIEW', 'RESOLVED');

-- CreateEnum
CREATE TYPE "deal_b2b_status" AS ENUM ('OPEN', 'CLOSED');

-- CreateEnum
CREATE TYPE "deal_quote_status" AS ENUM ('PENDING', 'ACCEPTED', 'REJECTED');

-- CreateTable
CREATE TABLE "deal_reports" (
    "id" UUID NOT NULL,
    "reporter_user_id" TEXT NOT NULL,
    "idempotency_key" VARCHAR(128) NOT NULL,
    "target_type" VARCHAR(16) NOT NULL,
    "target_id" VARCHAR(128) NOT NULL,
    "reason" VARCHAR(80) NOT NULL,
    "details" VARCHAR(2000),
    "status" "deal_report_status" NOT NULL DEFAULT 'OPEN',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "deal_reports_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "deal_flags" (
    "id" UUID NOT NULL,
    "flag_type" VARCHAR(64) NOT NULL,
    "user_id" TEXT,
    "target_type" VARCHAR(16),
    "target_id" VARCHAR(128),
    "signal_count" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "resolved_at" TIMESTAMPTZ(6),

    CONSTRAINT "deal_flags_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "deal_risk_flags" (
    "id" UUID NOT NULL,
    "target_type" VARCHAR(16) NOT NULL,
    "target_id" UUID NOT NULL,
    "actor_user_id" TEXT NOT NULL,
    "risk" "deal_risk_level" NOT NULL,
    "reasons" TEXT[],
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "deal_risk_flags_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "deal_offers" (
    "id" UUID NOT NULL,
    "buyer_user_id" TEXT NOT NULL,
    "seller_user_id" TEXT NOT NULL,
    "product_name" TEXT NOT NULL,
    "price" DECIMAL(12,2) NOT NULL,
    "currency" VARCHAR(3) NOT NULL DEFAULT 'INR',
    "idempotency_key" VARCHAR(128),
    "status" "deal_offer_status" NOT NULL DEFAULT 'PENDING',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "deal_offers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "deal_b2b_requests" (
    "id" UUID NOT NULL,
    "requester_user_id" TEXT NOT NULL,
    "idempotency_key" VARCHAR(128) NOT NULL,
    "category" VARCHAR(120) NOT NULL,
    "item" VARCHAR(300) NOT NULL,
    "quantity" VARCHAR(80) NOT NULL,
    "needed_by" VARCHAR(80) NOT NULL,
    "area" VARCHAR(300) NOT NULL,
    "budget" DECIMAL(12,2),
    "status" "deal_b2b_status" NOT NULL DEFAULT 'OPEN',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "deal_b2b_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "deal_quotes" (
    "id" UUID NOT NULL,
    "request_id" UUID NOT NULL,
    "seller_user_id" TEXT NOT NULL,
    "supplier_shop_id" TEXT NOT NULL,
    "idempotency_key" VARCHAR(128) NOT NULL,
    "price" DECIMAL(12,2) NOT NULL,
    "delivery_date" VARCHAR(80) NOT NULL,
    "notes" VARCHAR(1000),
    "status" "deal_quote_status" NOT NULL DEFAULT 'PENDING',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "deal_quotes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "deal_deals" (
    "id" UUID NOT NULL,
    "offer_id" UUID,
    "quote_id" UUID,
    "buyer_user_id" TEXT NOT NULL,
    "seller_user_id" TEXT NOT NULL,
    "acceptance_idempotency_key" VARCHAR(128),
    "accepted_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "buyer_done_at" TIMESTAMPTZ(6),
    "seller_done_at" TIMESTAMPTZ(6),
    "done_at" TIMESTAMPTZ(6),
    "follow_up_sent_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "deal_deals_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "deal_disputes" (
    "id" UUID NOT NULL,
    "deal_id" UUID NOT NULL,
    "opened_by_user_id" TEXT NOT NULL,
    "idempotency_key" VARCHAR(128) NOT NULL,
    "reason" VARCHAR(2000) NOT NULL,
    "status" "deal_dispute_status" NOT NULL DEFAULT 'OPEN',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "deal_disputes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "deal_dispute_messages" (
    "id" UUID NOT NULL,
    "dispute_id" UUID NOT NULL,
    "sender_user_id" TEXT NOT NULL,
    "idempotency_key" VARCHAR(128) NOT NULL,
    "text" VARCHAR(2000) NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "deal_dispute_messages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "deal_reviews" (
    "id" UUID NOT NULL,
    "deal_id" UUID NOT NULL,
    "reviewer_user_id" TEXT NOT NULL,
    "idempotency_key" VARCHAR(128),
    "shop_id" TEXT NOT NULL,
    "text" VARCHAR(1000) NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "deal_reviews_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "deal_ratings" (
    "id" UUID NOT NULL,
    "deal_id" UUID NOT NULL,
    "rater_user_id" TEXT NOT NULL,
    "idempotency_key" VARCHAR(128),
    "shop_id" TEXT NOT NULL,
    "score" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "deal_ratings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "shop_stats" (
    "shop_id" TEXT NOT NULL,
    "response_time_avg" DOUBLE PRECISION,
    "rating_avg" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "review_count" INTEGER NOT NULL DEFAULT 0,
    "deals_done" INTEGER NOT NULL DEFAULT 0,
    "offers_received" INTEGER NOT NULL DEFAULT 0,
    "last_active" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "shop_stats_pkey" PRIMARY KEY ("shop_id")
);

-- CreateTable
CREATE TABLE "deal_notifications" (
    "id" UUID NOT NULL,
    "user_id" TEXT NOT NULL,
    "type" "deal_notification_type" NOT NULL,
    "message" VARCHAR(200) NOT NULL,
    "related_id" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "deal_notifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "deal_push_subscriptions" (
    "id" UUID NOT NULL,
    "user_id" TEXT NOT NULL,
    "endpoint" TEXT NOT NULL,
    "p256dh" VARCHAR(512) NOT NULL,
    "auth" VARCHAR(512) NOT NULL,
    "idempotency_key" VARCHAR(128) NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "deal_push_subscriptions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "deal_phone_share_log" (
    "id" UUID NOT NULL,
    "deal_id" UUID NOT NULL,
    "viewer_user_id" TEXT NOT NULL,
    "phone_owner_user_id" TEXT NOT NULL,
    "shared_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "deal_phone_share_log_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "deal_chats" (
    "id" UUID NOT NULL,
    "participant_one_user_id" TEXT NOT NULL,
    "participant_two_user_id" TEXT NOT NULL,
    "offer_id" UUID,
    "need_id" UUID,
    "idempotency_key" VARCHAR(128),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "deal_chats_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "deal_seller_faq" (
    "id" UUID NOT NULL,
    "seller_user_id" TEXT NOT NULL,
    "shop_id" TEXT NOT NULL,
    "idempotency_key" VARCHAR(128) NOT NULL,
    "question" VARCHAR(500) NOT NULL,
    "answer" VARCHAR(2000) NOT NULL,
    "language" VARCHAR(12) NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "deal_seller_faq_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "deal_order_drafts" (
    "id" UUID NOT NULL,
    "chat_id" UUID NOT NULL,
    "seller_user_id" TEXT NOT NULL,
    "buyer_user_id" TEXT NOT NULL,
    "idempotency_key" VARCHAR(128) NOT NULL,
    "item" VARCHAR(300),
    "quantity" VARCHAR(80),
    "needed_by" VARCHAR(80),
    "notes" VARCHAR(1000),
    "hand_over" BOOLEAN NOT NULL DEFAULT false,
    "handover_reason" VARCHAR(80),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "deal_order_drafts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "deal_messages" (
    "id" UUID NOT NULL,
    "chat_id" UUID NOT NULL,
    "sender_user_id" TEXT NOT NULL,
    "text" VARCHAR(2000) NOT NULL,
    "idempotency_key" VARCHAR(128),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "deal_messages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "deal_consents" (
    "id" UUID NOT NULL,
    "chat_id" UUID NOT NULL,
    "user_id" TEXT NOT NULL,
    "granted_at" TIMESTAMPTZ(6),
    "withdrawn_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "deal_consents_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "deal_reports_target_type_target_id_created_at_idx" ON "deal_reports"("target_type", "target_id", "created_at");

-- CreateIndex
CREATE INDEX "deal_reports_status_created_at_id_idx" ON "deal_reports"("status", "created_at", "id");

-- CreateIndex
CREATE UNIQUE INDEX "deal_reports_reporter_user_id_idempotency_key_key" ON "deal_reports"("reporter_user_id", "idempotency_key");

-- CreateIndex
CREATE INDEX "deal_flags_resolved_at_created_at_idx" ON "deal_flags"("resolved_at", "created_at");

-- CreateIndex
CREATE INDEX "deal_flags_user_id_created_at_idx" ON "deal_flags"("user_id", "created_at");

-- CreateIndex
CREATE INDEX "deal_flags_target_type_target_id_created_at_idx" ON "deal_flags"("target_type", "target_id", "created_at");

-- CreateIndex
CREATE INDEX "deal_risk_flags_target_type_target_id_idx" ON "deal_risk_flags"("target_type", "target_id");

-- CreateIndex
CREATE INDEX "deal_risk_flags_actor_user_id_created_at_idx" ON "deal_risk_flags"("actor_user_id", "created_at");

-- CreateIndex
CREATE INDEX "deal_offers_buyer_user_id_status_idx" ON "deal_offers"("buyer_user_id", "status");

-- CreateIndex
CREATE INDEX "deal_offers_seller_user_id_status_idx" ON "deal_offers"("seller_user_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "deal_offers_buyer_user_id_idempotency_key_key" ON "deal_offers"("buyer_user_id", "idempotency_key");

-- CreateIndex
CREATE INDEX "deal_b2b_requests_status_category_created_at_id_idx" ON "deal_b2b_requests"("status", "category", "created_at", "id");

-- CreateIndex
CREATE UNIQUE INDEX "deal_b2b_requests_requester_user_id_idempotency_key_key" ON "deal_b2b_requests"("requester_user_id", "idempotency_key");

-- CreateIndex
CREATE INDEX "deal_quotes_request_id_status_created_at_idx" ON "deal_quotes"("request_id", "status", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "deal_quotes_seller_user_id_idempotency_key_key" ON "deal_quotes"("seller_user_id", "idempotency_key");

-- CreateIndex
CREATE UNIQUE INDEX "deal_quotes_request_id_seller_user_id_key" ON "deal_quotes"("request_id", "seller_user_id");

-- CreateIndex
CREATE UNIQUE INDEX "deal_deals_offer_id_key" ON "deal_deals"("offer_id");

-- CreateIndex
CREATE UNIQUE INDEX "deal_deals_quote_id_key" ON "deal_deals"("quote_id");

-- CreateIndex
CREATE INDEX "deal_disputes_deal_id_created_at_idx" ON "deal_disputes"("deal_id", "created_at");

-- CreateIndex
CREATE INDEX "deal_disputes_status_created_at_idx" ON "deal_disputes"("status", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "deal_disputes_opened_by_user_id_idempotency_key_key" ON "deal_disputes"("opened_by_user_id", "idempotency_key");

-- CreateIndex
CREATE INDEX "deal_dispute_messages_dispute_id_created_at_id_idx" ON "deal_dispute_messages"("dispute_id", "created_at", "id");

-- CreateIndex
CREATE UNIQUE INDEX "deal_dispute_messages_dispute_id_sender_user_id_idempotency_key" ON "deal_dispute_messages"("dispute_id", "sender_user_id", "idempotency_key");

-- CreateIndex
CREATE INDEX "deal_reviews_shop_id_created_at_id_idx" ON "deal_reviews"("shop_id", "created_at", "id");

-- CreateIndex
CREATE UNIQUE INDEX "deal_reviews_deal_id_reviewer_user_id_key" ON "deal_reviews"("deal_id", "reviewer_user_id");

-- CreateIndex
CREATE UNIQUE INDEX "deal_reviews_reviewer_user_id_idempotency_key_key" ON "deal_reviews"("reviewer_user_id", "idempotency_key");

-- CreateIndex
CREATE INDEX "deal_ratings_shop_id_created_at_idx" ON "deal_ratings"("shop_id", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "deal_ratings_deal_id_rater_user_id_key" ON "deal_ratings"("deal_id", "rater_user_id");

-- CreateIndex
CREATE UNIQUE INDEX "deal_ratings_rater_user_id_idempotency_key_key" ON "deal_ratings"("rater_user_id", "idempotency_key");

-- CreateIndex
CREATE INDEX "deal_notifications_user_id_created_at_id_idx" ON "deal_notifications"("user_id", "created_at", "id");

-- CreateIndex
CREATE UNIQUE INDEX "deal_notifications_user_id_type_related_id_key" ON "deal_notifications"("user_id", "type", "related_id");

-- CreateIndex
CREATE INDEX "deal_push_subscriptions_user_id_created_at_idx" ON "deal_push_subscriptions"("user_id", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "deal_push_subscriptions_user_id_idempotency_key_key" ON "deal_push_subscriptions"("user_id", "idempotency_key");

-- CreateIndex
CREATE UNIQUE INDEX "deal_push_subscriptions_user_id_endpoint_key" ON "deal_push_subscriptions"("user_id", "endpoint");

-- CreateIndex
CREATE INDEX "deal_phone_share_log_deal_id_shared_at_idx" ON "deal_phone_share_log"("deal_id", "shared_at");

-- CreateIndex
CREATE INDEX "deal_chats_participant_one_user_id_created_at_idx" ON "deal_chats"("participant_one_user_id", "created_at");

-- CreateIndex
CREATE INDEX "deal_chats_participant_two_user_id_created_at_idx" ON "deal_chats"("participant_two_user_id", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "deal_chats_participant_one_user_id_idempotency_key_key" ON "deal_chats"("participant_one_user_id", "idempotency_key");

-- CreateIndex
CREATE INDEX "deal_seller_faq_seller_user_id_language_created_at_idx" ON "deal_seller_faq"("seller_user_id", "language", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "deal_seller_faq_seller_user_id_idempotency_key_key" ON "deal_seller_faq"("seller_user_id", "idempotency_key");

-- CreateIndex
CREATE UNIQUE INDEX "deal_order_drafts_chat_id_key" ON "deal_order_drafts"("chat_id");

-- CreateIndex
CREATE INDEX "deal_order_drafts_seller_user_id_created_at_idx" ON "deal_order_drafts"("seller_user_id", "created_at");

-- CreateIndex
CREATE INDEX "deal_order_drafts_buyer_user_id_created_at_idx" ON "deal_order_drafts"("buyer_user_id", "created_at");

-- CreateIndex
CREATE INDEX "deal_messages_chat_id_created_at_id_idx" ON "deal_messages"("chat_id", "created_at", "id");

-- CreateIndex
CREATE UNIQUE INDEX "deal_messages_chat_id_sender_user_id_idempotency_key_key" ON "deal_messages"("chat_id", "sender_user_id", "idempotency_key");

-- CreateIndex
CREATE UNIQUE INDEX "deal_consents_chat_id_user_id_key" ON "deal_consents"("chat_id", "user_id");

-- AddForeignKey
ALTER TABLE "deal_quotes" ADD CONSTRAINT "deal_quotes_request_id_fkey" FOREIGN KEY ("request_id") REFERENCES "deal_b2b_requests"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "deal_deals" ADD CONSTRAINT "deal_deals_offer_id_fkey" FOREIGN KEY ("offer_id") REFERENCES "deal_offers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "deal_deals" ADD CONSTRAINT "deal_deals_quote_id_fkey" FOREIGN KEY ("quote_id") REFERENCES "deal_quotes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "deal_disputes" ADD CONSTRAINT "deal_disputes_deal_id_fkey" FOREIGN KEY ("deal_id") REFERENCES "deal_deals"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "deal_dispute_messages" ADD CONSTRAINT "deal_dispute_messages_dispute_id_fkey" FOREIGN KEY ("dispute_id") REFERENCES "deal_disputes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "deal_reviews" ADD CONSTRAINT "deal_reviews_deal_id_fkey" FOREIGN KEY ("deal_id") REFERENCES "deal_deals"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "deal_ratings" ADD CONSTRAINT "deal_ratings_deal_id_fkey" FOREIGN KEY ("deal_id") REFERENCES "deal_deals"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "deal_phone_share_log" ADD CONSTRAINT "deal_phone_share_log_deal_id_fkey" FOREIGN KEY ("deal_id") REFERENCES "deal_deals"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "deal_chats" ADD CONSTRAINT "deal_chats_offer_id_fkey" FOREIGN KEY ("offer_id") REFERENCES "deal_offers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "deal_order_drafts" ADD CONSTRAINT "deal_order_drafts_chat_id_fkey" FOREIGN KEY ("chat_id") REFERENCES "deal_chats"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "deal_messages" ADD CONSTRAINT "deal_messages_chat_id_fkey" FOREIGN KEY ("chat_id") REFERENCES "deal_chats"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "deal_consents" ADD CONSTRAINT "deal_consents_chat_id_fkey" FOREIGN KEY ("chat_id") REFERENCES "deal_chats"("id") ON DELETE CASCADE ON UPDATE CASCADE;
