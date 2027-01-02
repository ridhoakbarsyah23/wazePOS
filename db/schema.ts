import { sql } from "drizzle-orm";
import { boolean, check, date, index, integer, jsonb, pgTable, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";

const timestamps = {
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
};

export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").default(false).notNull(),
  image: text("image"),
  /** Waktu user menyetujui Kebijakan Privasi (checkbox register/onboarding). */
  privacyAcceptedAt: timestamp("privacy_accepted_at", { withTimezone: true }),
  ...timestamps,
});

export const session = pgTable(
  "session",
  {
    id: text("id").primaryKey(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    token: text("token").notNull().unique(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    ...timestamps,
  },
  (table) => [index("session_user_id_idx").on(table.userId)],
);

export const account = pgTable(
  "account",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: timestamp("access_token_expires_at", { withTimezone: true }),
    refreshTokenExpiresAt: timestamp("refresh_token_expires_at", { withTimezone: true }),
    scope: text("scope"),
    password: text("password"),
    ...timestamps,
  },
  (table) => [
    index("account_user_id_idx").on(table.userId),
    uniqueIndex("account_provider_account_idx").on(table.providerId, table.accountId),
  ],
);

export const verification = pgTable(
  "verification",
  {
    id: text("id").primaryKey(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    ...timestamps,
  },
  (table) => [index("verification_identifier_idx").on(table.identifier)],
);

export const business = pgTable("business", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  type: text("type").notNull(),
  timezone: text("timezone").default("Asia/Jakarta").notNull(),
  currency: text("currency").default("IDR").notNull(),
  onboardingCompleted: boolean("onboarding_completed").default(false).notNull(),
  receiptSettings: jsonb("receipt_settings"),
  ...timestamps,
});

export const businessMember = pgTable(
  "business_member",
  {
    id: text("id").primaryKey(),
    businessId: text("business_id")
      .notNull()
      .references(() => business.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    role: text("role").$type<"owner" | "admin" | "cashier">().default("cashier").notNull(),
    ...timestamps,
  },
  (table) => [
    uniqueIndex("business_member_business_user_idx").on(table.businessId, table.userId),
    uniqueIndex("business_member_user_id_idx").on(table.userId),
  ],
);

export const outlet = pgTable(
  "outlet",
  {
    id: text("id").primaryKey(),
    businessId: text("business_id")
      .notNull()
      .references(() => business.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    slug: text("slug").notNull(),
    address: text("address"),
    ...timestamps,
  },
  (table) => [
    index("outlet_business_id_idx").on(table.businessId),
    index("outlet_business_name_idx").on(table.businessId, table.name),
    uniqueIndex("outlet_business_slug_idx").on(table.businessId, table.slug),
  ],
);

export const customer = pgTable(
  "customer",
  {
    id: text("id").primaryKey(),
    businessId: text("business_id")
      .notNull()
      .references(() => business.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    phone: text("phone"),
    email: text("email"),
    note: text("note"),
    ...timestamps,
  },
  (table) => [
    index("customer_business_id_idx").on(table.businessId),
    index("customer_business_name_idx").on(table.businessId, table.name),
    uniqueIndex("customer_business_phone_idx")
      .on(table.businessId, table.phone)
      .where(sql`${table.phone} is not null`),
  ],
);

export const subscription = pgTable(
  "subscription",
  {
    id: text("id").primaryKey(),
    businessId: text("business_id")
      .notNull()
      .references(() => business.id, { onDelete: "cascade" }),
    plan: text("plan").$type<"tumbuh" | "bisnis">().default("tumbuh").notNull(),
    status: text("status").$type<"trialing" | "active" | "past_due" | "cancelled">().default("trialing").notNull(),
    /** Siklus penagihan paket: bulanan atau tahunan. */
    billingCycle: text("billing_cycle").$type<"monthly" | "yearly">().default("yearly").notNull(),
    /** Jumlah gerai yang tercakup dalam langganan (1 untuk Tumbuh, 1..5 untuk Bisnis). */
    outletQuota: integer("outlet_quota").default(1).notNull(),
    /** Versi struktur harga & kuota agar pelanggan lama (legacy_v1) tidak terdampak perubahan harga/batas baru. */
    pricingVersion: text("pricing_version").$type<"legacy_v1" | "v2_2027">().default("v2_2027").notNull(),
    /** Override batas paket per akun (opsional, untuk grandfathering/negosiasi khusus). */
    customLimits: jsonb("custom_limits").$type<{
      maxOutlets?: number;
      maxStaff?: number;
      maxProducts?: number;
      maxCustomers?: number;
    } | null>(),
    /** Tanggal mulai masa uji coba per akun (acuan batas maksimal perpanjangan admin 30 hari). */
    trialStartedAt: timestamp("trial_started_at", { withTimezone: true }).defaultNow().notNull(),
    trialEndsAt: timestamp("trial_ends_at", { withTimezone: true }).notNull(),
    /** Penanda historis (migrasi 0024); dijaga untuk kompatibilitas mundur. */
    trialReminderSentAt: timestamp("trial_reminder_sent_at", { withTimezone: true }),
    /** Penanda pengiriman email pengingat H-3 sebelum masa trial berakhir. */
    trialReminder3dSentAt: timestamp("trial_reminder_3d_sent_at", { withTimezone: true }),
    /** Penanda pengiriman email pengingat H-1 sebelum masa trial berakhir. */
    trialReminder1dSentAt: timestamp("trial_reminder_1d_sent_at", { withTimezone: true }),
    currentPeriodStart: timestamp("current_period_start", { withTimezone: true }),
    currentPeriodEnd: timestamp("current_period_end", { withTimezone: true }),
    cancelAtPeriodEnd: boolean("cancel_at_period_end").default(false).notNull(),
    ...timestamps,
  },
  (table) => [
    uniqueIndex("subscription_business_id_idx").on(table.businessId),
    check("subscription_billing_cycle_check", sql`${table.billingCycle} in ('monthly', 'yearly')`),
    check("subscription_outlet_quota_check", sql`${table.outletQuota} between 1 and 5`),
    check("subscription_pricing_version_check", sql`${table.pricingVersion} in ('legacy_v1', 'v2_2027')`),
  ],
);

export const subscriptionPayment = pgTable(
  "subscription_payment",
  {
    id: text("id").primaryKey(),
    businessId: text("business_id").notNull().references(() => business.id, { onDelete: "cascade" }),
    subscriptionId: text("subscription_id").notNull().references(() => subscription.id, { onDelete: "cascade" }),
    plan: text("plan").$type<"tumbuh" | "bisnis">().notNull(),
    /** Siklus penagihan yang dibayar pada order ini (bulanan atau tahunan). */
    billingCycle: text("billing_cycle").$type<"monthly" | "yearly">().default("yearly").notNull(),
    /** Jumlah gerai yang dibayar pada order ini (1..5). */
    outletCount: integer("outlet_count").default(1).notNull(),
    amount: integer("amount").notNull(),
    currency: text("currency").default("IDR").notNull(),
    provider: text("provider").default("bank_transfer").notNull(),
    providerOrderId: text("provider_order_id").notNull(),
    status: text("status").$type<"pending" | "paid" | "failed" | "expired" | "refunded">().default("pending").notNull(),
    /** Bank pengirim dana (diisi owner saat upload bukti transfer). */
    senderBank: text("sender_bank"),
    /** Nama pemilik rekening pengirim (diisi owner saat upload bukti). */
    senderAccountName: text("sender_account_name"),
    /** Bukti transfer sebagai base64 (tanpa prefix data URL), maks ~4MB. */
    transferProofData: text("transfer_proof_data"),
    transferProofMime: text("transfer_proof_mime"),
    transferProofUploadedAt: timestamp("transfer_proof_uploaded_at", { withTimezone: true }),
    /** Email admin yang memverifikasi (approve/reject). */
    verifiedBy: text("verified_by"),
    verifiedAt: timestamp("verified_at", { withTimezone: true }),
    verificationNote: text("verification_note"),
    paidAt: timestamp("paid_at", { withTimezone: true }),
    /** Penanda dana sudah dicairkan ke rekening pribadi (hanya untuk status paid). */
    disbursedAt: timestamp("disbursed_at", { withTimezone: true }),
    /** Email admin yang mencatat pencairan. */
    disbursedBy: text("disbursed_by"),
    /** Referensi pencairan (mis. ID mutasi / bukti transfer keluar). */
    disbursementReference: text("disbursement_reference"),
    disbursementNote: text("disbursement_note"),
    ...timestamps,
  },
  (table) => [
    index("subscription_payment_business_id_idx").on(table.businessId),
    index("subscription_payment_subscription_id_idx").on(table.subscriptionId),
    uniqueIndex("subscription_payment_order_id_idx").on(table.providerOrderId),
    uniqueIndex("subscription_payment_pending_subscription_idx")
      .on(table.subscriptionId)
      .where(sql`${table.status} = 'pending'`),
    check("subscription_payment_billing_cycle_check", sql`${table.billingCycle} in ('monthly', 'yearly')`),
    check("subscription_payment_outlet_count_check", sql`${table.outletCount} between 1 and 5`),
  ],
);

export const platformAdminAuditLog = pgTable(
  "platform_admin_audit_log",
  {
    id: text("id").primaryKey(),
    businessId: text("business_id").references(() => business.id, { onDelete: "set null" }),
    actorUserId: text("actor_user_id").references(() => user.id, { onDelete: "set null" }),
    actorEmail: text("actor_email").notNull(),
    actorName: text("actor_name"),
    action: text("action")
      .$type<
        | "business_detail_view"
        | "business_export"
        | "subscription_export"
        | "payment_export"
        | "business_follow_up_created"
        | "payment_verified"
        | "payment_disbursed"
        | "trial_extended"
      >()
      .notNull(),
    entityType: text("entity_type")
      .$type<"business" | "business_directory" | "subscription" | "subscription_directory" | "payment_directory" | "payment">()
      .notNull(),
    entityId: text("entity_id"),
    metadata: jsonb("metadata").$type<Record<string, unknown>>(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("platform_admin_audit_business_created_idx").on(table.businessId, table.createdAt),
    index("platform_admin_audit_actor_created_idx").on(table.actorUserId, table.createdAt),
    index("platform_admin_audit_action_created_idx").on(table.action, table.createdAt),
  ],
);

export const platformAdminFollowUp = pgTable(
  "platform_admin_follow_up",
  {
    id: text("id").primaryKey(),
    businessId: text("business_id").notNull().references(() => business.id, { onDelete: "cascade" }),
    note: text("note").notNull(),
    status: text("status").$type<"open" | "in_progress" | "completed">().notNull(),
    followUpDate: date("follow_up_date", { mode: "string" }),
    authorUserId: text("author_user_id").references(() => user.id, { onDelete: "set null" }),
    authorName: text("author_name").notNull(),
    authorEmail: text("author_email").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("platform_admin_follow_up_business_created_idx").on(table.businessId, table.createdAt, table.id),
    check("platform_admin_follow_up_status_check", sql`${table.status} in ('open', 'in_progress', 'completed')`),
    check("platform_admin_follow_up_note_check", sql`char_length(trim(${table.note})) between 1 and 2000`),
    check("platform_admin_follow_up_completed_date_check", sql`${table.status} <> 'completed' or ${table.followUpDate} is null`),
  ],
);

export const lead = pgTable(
  "lead",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    whatsapp: text("whatsapp").notNull(),
    businessName: text("business_name").notNull(),
    businessType: text("business_type").notNull(),
    outlets: text("outlets").notNull(),
    message: text("message"),
    source: text("source").default("marketing_form").notNull(),
    status: text("status").$type<"new" | "contacted" | "interested" | "not_qualified">().default("new").notNull(),
    followUpNote: text("follow_up_note"),
    followUpDate: date("follow_up_date", { mode: "string" }),
    statusUpdatedAt: timestamp("status_updated_at", { withTimezone: true }),
    webhookDeliveredAt: timestamp("webhook_delivered_at", { withTimezone: true }),
    ...timestamps,
  },
  (table) => [
    index("lead_created_at_idx").on(table.createdAt),
    index("lead_status_created_at_idx").on(table.status, table.createdAt),
    index("lead_follow_up_date_idx").on(table.followUpDate),
    index("lead_whatsapp_idx").on(table.whatsapp),
    check("lead_status_check", sql`${table.status} in ('new', 'contacted', 'interested', 'not_qualified')`),
    check("lead_follow_up_note_check", sql`${table.followUpNote} is null or char_length(trim(${table.followUpNote})) between 1 and 2000`),
  ],
);

export const category = pgTable(
  "category",
  {
    id: text("id").primaryKey(),
    businessId: text("business_id")
      .notNull()
      .references(() => business.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    ...timestamps,
  },
  (table) => [
    index("category_business_id_idx").on(table.businessId),
    uniqueIndex("category_business_name_idx").on(table.businessId, table.name),
  ],
);

export const product = pgTable(
  "product",
  {
    id: text("id").primaryKey(),
    businessId: text("business_id")
      .notNull()
      .references(() => business.id, { onDelete: "cascade" }),
    categoryId: text("category_id").references(() => category.id, { onDelete: "set null" }),
    name: text("name").notNull(),
    sku: text("sku"),
    sellingPrice: integer("selling_price").notNull(),
    costPrice: integer("cost_price").default(0).notNull(),
    trackStock: boolean("track_stock").default(true).notNull(),
    isActive: boolean("is_active").default(true).notNull(),
    ...timestamps,
  },
  (table) => [
    index("product_business_id_idx").on(table.businessId),
    index("product_business_active_name_idx").on(table.businessId, table.isActive, table.name),
    index("product_category_id_idx").on(table.categoryId),
    uniqueIndex("product_business_sku_idx").on(table.businessId, table.sku),
  ],
);

export const inventoryStock = pgTable(
  "inventory_stock",
  {
    id: text("id").primaryKey(),
    businessId: text("business_id")
      .notNull()
      .references(() => business.id, { onDelete: "cascade" }),
    outletId: text("outlet_id")
      .notNull()
      .references(() => outlet.id, { onDelete: "cascade" }),
    productId: text("product_id")
      .notNull()
      .references(() => product.id, { onDelete: "cascade" }),
    quantity: integer("quantity").default(0).notNull(),
    lowStockThreshold: integer("low_stock_threshold").default(5).notNull(),
    ...timestamps,
  },
  (table) => [
    index("inventory_stock_business_id_idx").on(table.businessId),
    index("inventory_stock_outlet_id_idx").on(table.outletId),
    uniqueIndex("inventory_stock_product_outlet_idx").on(table.productId, table.outletId),
  ],
);

export const stockMovement = pgTable(
  "stock_movement",
  {
    id: text("id").primaryKey(),
    businessId: text("business_id")
      .notNull()
      .references(() => business.id, { onDelete: "cascade" }),
    outletId: text("outlet_id")
      .notNull()
      .references(() => outlet.id, { onDelete: "cascade" }),
    productId: text("product_id")
      .notNull()
      .references(() => product.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "restrict" }),
    type: text("type").$type<"adjustment" | "sale" | "restock">().notNull(),
    quantity: integer("quantity").notNull(),
    note: text("note"),
    ...timestamps,
  },
  (table) => [
    index("stock_movement_business_id_idx").on(table.businessId),
    index("stock_movement_outlet_id_idx").on(table.outletId),
    index("stock_movement_product_id_idx").on(table.productId),
    index("stock_movement_created_at_idx").on(table.createdAt),
    index("stock_movement_business_created_at_idx").on(table.businessId, table.createdAt),
  ],
);

export const cashShift = pgTable(
  "cash_shift",
  {
    id: text("id").primaryKey(),
    businessId: text("business_id").notNull().references(() => business.id, { onDelete: "cascade" }),
    outletId: text("outlet_id").notNull().references(() => outlet.id, { onDelete: "restrict" }),
    cashierId: text("cashier_id").notNull().references(() => user.id, { onDelete: "restrict" }),
    openingCash: integer("opening_cash").notNull(),
    closingCash: integer("closing_cash"),
    expectedCash: integer("expected_cash"),
    status: text("status").$type<"open" | "closed">().default("open").notNull(),
    openedAt: timestamp("opened_at", { withTimezone: true }).defaultNow().notNull(),
    closedAt: timestamp("closed_at", { withTimezone: true }),
    ...timestamps,
  },
  (table) => [
    index("cash_shift_business_id_idx").on(table.businessId),
    index("cash_shift_outlet_id_idx").on(table.outletId),
    index("cash_shift_cashier_id_idx").on(table.cashierId),
    uniqueIndex("cash_shift_open_cashier_idx")
      .on(table.businessId, table.cashierId)
      .where(sql`${table.status} = 'open'`),
  ],
);

export const cashExpense = pgTable(
  "cash_expense",
  {
    id: text("id").primaryKey(),
    businessId: text("business_id")
      .notNull()
      .references(() => business.id, { onDelete: "cascade" }),
    outletId: text("outlet_id")
      .notNull()
      .references(() => outlet.id, { onDelete: "restrict" }),
    createdById: text("created_by_id")
      .notNull()
      .references(() => user.id, { onDelete: "restrict" }),
    category: text("category")
      .$type<"belanja" | "gaji" | "sewa" | "operasional" | "lainnya">()
      .notNull(),
    amount: integer("amount").notNull(),
    note: text("note"),
    spentAt: timestamp("spent_at", { withTimezone: true }).defaultNow().notNull(),
    ...timestamps,
  },
  (table) => [
    index("cash_expense_business_id_idx").on(table.businessId),
    index("cash_expense_business_spent_at_idx").on(table.businessId, table.spentAt),
    index("cash_expense_business_outlet_spent_at_idx").on(
      table.businessId,
      table.outletId,
      table.spentAt,
    ),
    check("cash_expense_category_check", sql`${table.category} in ('belanja', 'gaji', 'sewa', 'operasional', 'lainnya')`),
    check("cash_expense_amount_check", sql`${table.amount} > 0 and ${table.amount} <= 2000000000`),
  ],
);

export const sale = pgTable(
  "sale",
  {
    id: text("id").primaryKey(),
    businessId: text("business_id")
      .notNull()
      .references(() => business.id, { onDelete: "cascade" }),
    outletId: text("outlet_id")
      .notNull()
      .references(() => outlet.id, { onDelete: "restrict" }),
    cashierId: text("cashier_id")
      .notNull()
      .references(() => user.id, { onDelete: "restrict" }),
    cashShiftId: text("cash_shift_id").references(() => cashShift.id, { onDelete: "restrict" }),
    customerId: text("customer_id").references(() => customer.id, { onDelete: "set null" }),
    clientRequestId: text("client_request_id"),
    invoiceNumber: text("invoice_number").notNull(),
    subtotal: integer("subtotal").notNull(),
    discount: integer("discount").default(0).notNull(),
    total: integer("total").notNull(),
    paidAmount: integer("paid_amount").notNull(),
    changeAmount: integer("change_amount").notNull(),
    paymentMethod: text("payment_method").$type<"cash" | "qris" | "debit" | "credit">().notNull(),
    status: text("status").$type<"completed" | "voided">().default("completed").notNull(),
    voidedAt: timestamp("voided_at", { withTimezone: true }),
    voidedById: text("voided_by_id").references(() => user.id, { onDelete: "restrict" }),
    voidReason: text("void_reason"),
    ...timestamps,
  },
  (table) => [
    index("sale_business_id_idx").on(table.businessId),
    index("sale_outlet_id_idx").on(table.outletId),
    index("sale_cash_shift_id_idx").on(table.cashShiftId),
    index("sale_business_customer_idx").on(table.businessId, table.customerId),
    index("sale_created_at_idx").on(table.createdAt),
    index("sale_business_status_created_at_idx").on(table.businessId, table.status, table.createdAt),
    index("sale_business_outlet_created_at_idx").on(table.businessId, table.outletId, table.createdAt),
    uniqueIndex("sale_business_invoice_idx").on(table.businessId, table.invoiceNumber),
    uniqueIndex("sale_business_client_request_idx").on(table.businessId, table.clientRequestId),
  ],
);

/**
 * Counter nomor invoice per usaha per hari (zona WIB).
 * Baris di-upsert secara atomik saat transaksi kasir, sehingga nomor antrian
 * tidak akan bentrok meskipun ada beberapa transaksi bersamaan.
 */
export const invoiceCounter = pgTable(
  "invoice_counter",
  {
    id: text("id").primaryKey(),
    businessId: text("business_id")
      .notNull()
      .references(() => business.id, { onDelete: "cascade" }),
    /** Kunci tanggal format YYYYMMDD zona Asia/Jakarta. */
    counterDate: text("counter_date").notNull(),
    lastNumber: integer("last_number").default(0).notNull(),
    ...timestamps,
  },
  (table) => [
    uniqueIndex("invoice_counter_business_date_idx").on(table.businessId, table.counterDate),
  ],
);

export const saleItem = pgTable(
  "sale_item",
  {
    id: text("id").primaryKey(),
    saleId: text("sale_id")
      .notNull()
      .references(() => sale.id, { onDelete: "cascade" }),
    productId: text("product_id")
      .notNull()
      .references(() => product.id, { onDelete: "restrict" }),
    productName: text("product_name").notNull(),
    quantity: integer("quantity").notNull(),
    unitPrice: integer("unit_price").notNull(),
    unitCost: integer("unit_cost"),
    subtotal: integer("subtotal").notNull(),
    /** Catatan dapur per item khusus wazePOS Business, mis. "less sugar". */
    note: text("note"),
    /**
     * Snapshot apakah stok gerai benar-benar dikurangi saat penjualan ini dibuat.
     * NULL = baris lama (sebelum kolom ini ada) sehingga void memakai heuristik
     * lama (produk melacak stok + paket saat ini).
     */
    stockDeducted: boolean("stock_deducted"),
    ...timestamps,
  },
  (table) => [
    index("sale_item_sale_id_idx").on(table.saleId),
    index("sale_item_product_id_idx").on(table.productId),
  ],
);

export const schema = {
  user,
  session,
  account,
  verification,
  business,
  businessMember,
  outlet,
  customer,
  subscription,
  subscriptionPayment,
  platformAdminAuditLog,
  platformAdminFollowUp,
  lead,
  category,
  product,
  inventoryStock,
  stockMovement,
  cashShift,
  cashExpense,
  sale,
  saleItem,
  invoiceCounter,
};
