import { sql } from "drizzle-orm";
import {
  check,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { z } from "zod/v4";
import {
  controlTowerCustomers,
  controlTowerModules,
  controlTowerPartners,
  controlTowerProducts,
  controlTowerSubmodules,
} from "./control-tower";

const timestamps = () => ({
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
});

export const controlTowerPlans = pgTable(
  "control_tower_plans",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    key: text("key").notNull(),
    name: text("name").notNull(),
    description: text("description"),
    status: text("status").notNull().default("draft"),
    createdByUserId: text("created_by_user_id").notNull(),
    createdByEmail: text("created_by_email").notNull(),
    ...timestamps(),
  },
  (table) => [
    uniqueIndex("control_tower_plans_key_uq").on(table.key),
    index("control_tower_plans_status_idx").on(table.status),
  ],
);

export const controlTowerPlanVersions = pgTable(
  "control_tower_plan_versions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    planId: uuid("plan_id")
      .notNull()
      .references(() => controlTowerPlans.id, { onDelete: "restrict" }),
    version: integer("version").notNull(),
    status: text("status").notNull().default("draft"),
    description: text("description"),
    userLimit: integer("user_limit"),
    branchLimit: integer("branch_limit"),
    customerLimit: integer("customer_limit"),
    usageLimits: jsonb("usage_limits")
      .$type<Record<string, number>>()
      .notNull()
      .default({}),
    allowedPartnerTiers: jsonb("allowed_partner_tiers")
      .$type<string[]>()
      .notNull()
      .default([]),
    allowedCustomerTypes: jsonb("allowed_customer_types")
      .$type<string[]>()
      .notNull()
      .default([]),
    createdByUserId: text("created_by_user_id").notNull(),
    createdByEmail: text("created_by_email").notNull(),
    approvedByUserId: text("approved_by_user_id"),
    approvedByEmail: text("approved_by_email"),
    approvedAt: timestamp("approved_at", { withTimezone: true }),
    ...timestamps(),
  },
  (table) => [
    uniqueIndex("control_tower_plan_versions_plan_version_uq").on(
      table.planId,
      table.version,
    ),
    index("control_tower_plan_versions_status_idx").on(table.status),
  ],
);

export const controlTowerPlanItems = pgTable(
  "control_tower_plan_items",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    planVersionId: uuid("plan_version_id")
      .notNull()
      .references(() => controlTowerPlanVersions.id, { onDelete: "restrict" }),
    productId: uuid("product_id")
      .notNull()
      .references(() => controlTowerProducts.id, { onDelete: "restrict" }),
    moduleId: uuid("module_id").references(() => controlTowerModules.id, {
      onDelete: "restrict",
    }),
    submoduleId: uuid("submodule_id").references(
      () => controlTowerSubmodules.id,
      { onDelete: "restrict" },
    ),
    includedFeatures: jsonb("included_features")
      .$type<string[]>()
      .notNull()
      .default([]),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("control_tower_plan_items_version_idx").on(table.planVersionId),
    index("control_tower_plan_items_product_idx").on(table.productId),
  ],
);

export const controlTowerEntitlementGrants = pgTable(
  "control_tower_entitlement_grants",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    customerId: uuid("customer_id").references(() => controlTowerCustomers.id, {
      onDelete: "restrict",
    }),
    partnerId: uuid("partner_id").references(() => controlTowerPartners.id, {
      onDelete: "restrict",
    }),
    grantingPartnerId: uuid("granting_partner_id").references(
      () => controlTowerPartners.id,
      { onDelete: "restrict" },
    ),
    productId: uuid("product_id")
      .notNull()
      .references(() => controlTowerProducts.id, { onDelete: "restrict" }),
    moduleId: uuid("module_id").references(() => controlTowerModules.id, {
      onDelete: "restrict",
    }),
    submoduleId: uuid("submodule_id").references(
      () => controlTowerSubmodules.id,
      { onDelete: "restrict" },
    ),
    planVersionId: uuid("plan_version_id").references(
      () => controlTowerPlanVersions.id,
      { onDelete: "restrict" },
    ),
    source: text("source").notNull(),
    status: text("status").notNull(),
    startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    idempotencyKey: text("idempotency_key").notNull(),
    version: integer("version").notNull().default(1),
    grantedByUserId: text("granted_by_user_id").notNull(),
    grantedByEmail: text("granted_by_email").notNull(),
    reason: text("reason").notNull(),
    ...timestamps(),
  },
  (table) => [
    check(
      "control_tower_entitlements_one_scope_ck",
      sql`(${table.customerId} is not null) <> (${table.partnerId} is not null)`,
    ),
    check(
      "control_tower_entitlements_submodule_parent_ck",
      sql`${table.submoduleId} is null or ${table.moduleId} is not null`,
    ),
    uniqueIndex("control_tower_entitlements_idempotency_uq").on(
      table.idempotencyKey,
    ),
    index("control_tower_entitlements_customer_idx").on(table.customerId),
    index("control_tower_entitlements_partner_idx").on(table.partnerId),
    index("control_tower_entitlements_product_module_idx").on(
      table.productId,
      table.moduleId,
      table.submoduleId,
    ),
    index("control_tower_entitlements_status_dates_idx").on(
      table.status,
      table.startsAt,
      table.expiresAt,
    ),
  ],
);

export const controlTowerEntitlementEvents = pgTable(
  "control_tower_entitlement_events",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    grantId: uuid("grant_id")
      .notNull()
      .references(() => controlTowerEntitlementGrants.id, {
        onDelete: "restrict",
      }),
    actorUserId: text("actor_user_id").notNull(),
    actorEmail: text("actor_email").notNull(),
    action: text("action").notNull(),
    reason: text("reason").notNull(),
    beforeState: jsonb("before_state").$type<Record<string, unknown> | null>(),
    afterState: jsonb("after_state")
      .$type<Record<string, unknown>>()
      .notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("control_tower_entitlement_events_grant_idx").on(
      table.grantId,
      table.createdAt,
    ),
  ],
);

export type ControlTowerPlan = typeof controlTowerPlans.$inferSelect;
export type ControlTowerPlanVersion = typeof controlTowerPlanVersions.$inferSelect;
export type ControlTowerPlanItem = typeof controlTowerPlanItems.$inferSelect;
export type ControlTowerEntitlementGrant =
  typeof controlTowerEntitlementGrants.$inferSelect;
export type ControlTowerEntitlementEvent =
  typeof controlTowerEntitlementEvents.$inferSelect;
export type ControlTowerPlanLimitInput = {
  userLimit: number | null;
  branchLimit: number | null;
  customerLimit: number | null;
  usageLimits: Record<string, number>;
};

export const controlTowerPlanLimitsSchema = z.object({
  userLimit: z.number().int().positive().nullable(),
  branchLimit: z.number().int().positive().nullable(),
  customerLimit: z.number().int().positive().nullable(),
  usageLimits: z.record(z.string().min(1).max(80), z.number().nonnegative()),
});
