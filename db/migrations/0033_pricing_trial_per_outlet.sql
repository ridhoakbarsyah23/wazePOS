ALTER TABLE "subscription" ADD COLUMN "billing_cycle" text DEFAULT 'yearly' NOT NULL;--> statement-breakpoint
ALTER TABLE "subscription" ADD COLUMN "outlet_quota" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "subscription" ADD COLUMN "pricing_version" text DEFAULT 'v2_2027' NOT NULL;--> statement-breakpoint
ALTER TABLE "subscription" ADD COLUMN "custom_limits" jsonb;--> statement-breakpoint
ALTER TABLE "subscription" ADD COLUMN "trial_started_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "subscription" ADD COLUMN "trial_reminder_3d_sent_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "subscription" ADD COLUMN "trial_reminder_1d_sent_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "subscription_payment" ADD COLUMN "billing_cycle" text DEFAULT 'yearly' NOT NULL;--> statement-breakpoint
ALTER TABLE "subscription_payment" ADD COLUMN "outlet_count" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "subscription" ADD CONSTRAINT "subscription_billing_cycle_check" CHECK ("subscription"."billing_cycle" in ('monthly', 'yearly'));--> statement-breakpoint
ALTER TABLE "subscription" ADD CONSTRAINT "subscription_outlet_quota_check" CHECK ("subscription"."outlet_quota" between 1 and 5);--> statement-breakpoint
ALTER TABLE "subscription" ADD CONSTRAINT "subscription_pricing_version_check" CHECK ("subscription"."pricing_version" in ('legacy_v1', 'v2_2027'));--> statement-breakpoint
ALTER TABLE "subscription_payment" ADD CONSTRAINT "subscription_payment_billing_cycle_check" CHECK ("subscription_payment"."billing_cycle" in ('monthly', 'yearly'));--> statement-breakpoint
ALTER TABLE "subscription_payment" ADD CONSTRAINT "subscription_payment_outlet_count_check" CHECK ("subscription_payment"."outlet_count" between 1 and 5);--> statement-breakpoint
-- Backfill tanggal mulai trial dari waktu pembuatan subscription agar perhitungan batas 30 hari akurat.
UPDATE "subscription"
SET "trial_started_at" = "created_at";--> statement-breakpoint
-- Pindahkan penanda pengingat H-1 lama agar akun yang sudah diingatkan tidak menerima email duplikat.
UPDATE "subscription"
SET "trial_reminder_1d_sent_at" = "trial_reminder_sent_at"
WHERE "trial_reminder_sent_at" IS NOT NULL;--> statement-breakpoint
-- Grandfathering pelanggan lama (aktif atau pernah berbayar sebelum migrasi ini):
-- pertahankan pricing_version = 'legacy_v1', siklus tahunan, dan kuota 5 gerai untuk Bisnis lama.
UPDATE "subscription" AS s
SET
  "pricing_version" = 'legacy_v1',
  "billing_cycle" = 'yearly',
  "outlet_quota" = CASE WHEN s."plan" = 'bisnis' THEN 5 ELSE 1 END
WHERE s."status" = 'active'
   OR EXISTS (
     SELECT 1
     FROM "subscription_payment" AS sp
     WHERE sp."subscription_id" = s."id"
       AND sp."status" = 'paid'
   );--> statement-breakpoint
-- Pastikan akun Bisnis non-aktif/trial eksisting memiliki outlet_quota minimal sebanyak gerai yang sudah dibuat.
UPDATE "subscription" AS s
SET "outlet_quota" = LEAST(
  5,
  GREATEST(
    1,
    COALESCE((SELECT COUNT(*)::integer FROM "outlet" AS o WHERE o."business_id" = s."business_id"), 1)
  )
)
WHERE s."plan" = 'bisnis'
  AND s."pricing_version" <> 'legacy_v1';--> statement-breakpoint
-- Backfill jumlah gerai pada riwayat pembayaran lama.
UPDATE "subscription_payment" AS sp
SET "outlet_count" = CASE
  WHEN sp."plan" = 'bisnis' THEN LEAST(
    5,
    GREATEST(
      1,
      COALESCE((SELECT COUNT(*)::integer FROM "outlet" AS o WHERE o."business_id" = sp."business_id"), 1)
    )
  )
  ELSE 1
END;
