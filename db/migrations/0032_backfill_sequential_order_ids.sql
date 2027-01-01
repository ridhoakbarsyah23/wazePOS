-- Backfill nomor order transfer bank manual format lama (WZP-<timestamp>-<hex>)
-- ke format sequential harian WZP-YYYYMMDD-NNNN (zona Asia/Jakarta).
-- Pesanan Midtrans sengaja tidak diubah agar tetap sinkron dengan order_id di server Midtrans.
WITH existing_seq AS (
  SELECT
    substring("provider_order_id" FROM '^WZP-([0-9]{8})-[0-9]+$') AS date_key,
    MAX((substring("provider_order_id" FROM '^WZP-[0-9]{8}-([0-9]+)$'))::integer) AS max_seq
  FROM "subscription_payment"
  WHERE "provider" = 'bank_transfer'
    AND "provider_order_id" ~ '^WZP-[0-9]{8}-[0-9]+$'
  GROUP BY 1
),
legacy_orders AS (
  SELECT
    sp."id",
    to_char(sp."created_at" AT TIME ZONE 'Asia/Jakarta', 'YYYYMMDD') AS date_key,
    ROW_NUMBER() OVER (
      PARTITION BY to_char(sp."created_at" AT TIME ZONE 'Asia/Jakarta', 'YYYYMMDD')
      ORDER BY sp."created_at" ASC, sp."id" ASC
    ) AS rn
  FROM "subscription_payment" AS sp
  WHERE sp."provider" = 'bank_transfer'
    AND sp."provider_order_id" !~ '^WZP-[0-9]{8}-[0-9]+$'
)
UPDATE "subscription_payment" AS sp
SET
  "provider_order_id" =
    'WZP-' || lo.date_key || '-' || lpad((COALESCE(es.max_seq, 0) + lo.rn)::text, 4, '0'),
  "updated_at" = NOW()
FROM legacy_orders AS lo
LEFT JOIN existing_seq AS es ON es.date_key = lo.date_key
WHERE sp."id" = lo."id";
