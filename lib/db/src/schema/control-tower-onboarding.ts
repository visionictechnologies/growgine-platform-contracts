import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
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

export const partnerBrandingPolicySchema = z.object({
  allowWhiteLabel: z.boolean(),
  allowSubdomain: z.boolean(),
  allowedSubdomainSuffixes: z.array(z.string()).default([]),
  allowCustomDomainRequests: z.boolean(),
  allowedPrimaryColors: z.array(z.string()).default([]),
  allowedSecondaryColors: z.array(z.string()).default([]),
});

export type PartnerBrandingPolicy = z.infer<
  typeof partnerBrandingPolicySchema
>;

export const controlTowerPartnerCatalogEntries = pgTable(
  "control_tower_partner_catalog_entries",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    partnerId: uuid("partner_id")
      .notNull()
      .references(() => controlTowerPartners.id, { onDelete: "restrict" }),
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
    scopeKey: text("scope_key").notNull(),
    status: text("status").notNull().default("active"),
    createdByUserId: text("created_by_user_id").notNull(),
    createdByEmail: text("created_by_email").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("control_tower_partner_catalog_scope_uq").on(
      table.partnerId,
      table.scopeKey,
    ),
    index("control_tower_partner_catalog_partner_idx").on(table.partnerId),
    index("control_tower_partner_catalog_product_idx").on(
      table.partnerId,
      table.productId,
    ),
  ],
);

export const controlTowerBrandingPolicies = pgTable(
  "control_tower_branding_policies",
  {
    scopeKey: text("scope_key").primaryKey(),
    partnerId: uuid("partner_id").references(() => controlTowerPartners.id, {
      onDelete: "restrict",
    }),
    policy: jsonb("policy")
      .$type<PartnerBrandingPolicy>()
      .notNull(),
    updatedByUserId: text("updated_by_user_id").notNull(),
    updatedByEmail: text("updated_by_email").notNull(),
    ...timestamps(),
  },
  (table) => [
    uniqueIndex("control_tower_branding_partner_uq").on(table.partnerId),
    index("control_tower_branding_partner_idx").on(table.partnerId),
  ],
);

export const controlTowerCustomerProfiles = pgTable(
  "control_tower_customer_profiles",
  {
    customerId: uuid("customer_id")
      .primaryKey()
      .references(() => controlTowerCustomers.id, { onDelete: "restrict" }),
    legalName: text("legal_name"),
    industry: text("industry"),
    contactPhone: text("contact_phone"),
    country: text("country"),
    state: text("state"),
    city: text("city"),
    businessAddress: text("business_address"),
    expectedUserCount: integer("expected_user_count"),
    expectedBranchCount: integer("expected_branch_count"),
    administratorName: text("administrator_name"),
    administratorEmail: text("administrator_email"),
    onboardingNotes: text("onboarding_notes"),
    customerLogoReference: text("customer_logo_reference"),
    brandName: text("brand_name"),
    primaryColor: text("primary_color"),
    secondaryColor: text("secondary_color"),
    faviconReference: text("favicon_reference"),
    preferredSubdomain: text("preferred_subdomain"),
    customDomainRequest: text("custom_domain_request"),
    customDomainStatus: text("custom_domain_status").notNull().default("none"),
    whiteLabelEnabled: boolean("white_label_enabled")
      .notNull()
      .default(false),
    ...timestamps(),
  },
);

export const controlTowerCustomerSelections = pgTable(
  "control_tower_customer_selections",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    customerId: uuid("customer_id")
      .notNull()
      .references(() => controlTowerCustomers.id, { onDelete: "restrict" }),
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
    selectionKey: text("selection_key").notNull(),
    status: text("status").notNull().default("pending_entitlement"),
    isCurrent: boolean("is_current").notNull().default(true),
    createdByUserId: text("created_by_user_id").notNull(),
    createdByEmail: text("created_by_email").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("control_tower_customer_selection_scope_uq").on(
      table.customerId,
      table.selectionKey,
    ).where(sql`${table.isCurrent} = true`),
    index("control_tower_customer_selection_customer_idx").on(table.customerId),
    index("control_tower_customer_selection_product_idx").on(table.productId),
  ],
);

export const controlTowerCustomerOnboardingTasks = pgTable(
  "control_tower_customer_onboarding_tasks",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    customerId: uuid("customer_id")
      .notNull()
      .references(() => controlTowerCustomers.id, { onDelete: "restrict" }),
    taskKey: text("task_key").notNull(),
    label: text("label").notNull(),
    status: text("status").notNull().default("pending"),
    required: boolean("required").notNull().default(true),
    details: jsonb("details").$type<Record<string, unknown>>().notNull().default({}),
    completedByUserId: text("completed_by_user_id"),
    completedByEmail: text("completed_by_email"),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    ...timestamps(),
  },
  (table) => [
    uniqueIndex("control_tower_customer_onboarding_task_uq").on(
      table.customerId,
      table.taskKey,
    ),
    index("control_tower_customer_onboarding_task_customer_idx").on(
      table.customerId,
    ),
  ],
);

export const controlTowerCustomerAccessControls = pgTable(
  "control_tower_customer_access_controls",
  {
    customerId: uuid("customer_id")
      .primaryKey()
      .references(() => controlTowerCustomers.id, { onDelete: "restrict" }),
    authority: text("authority").notNull().default("super_admin"),
    reason: text("reason"),
    previousStatus: text("previous_status"),
    changedByUserId: text("changed_by_user_id").notNull(),
    changedByEmail: text("changed_by_email").notNull(),
    changedAt: timestamp("changed_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
);

export const controlTowerProvisioningOperations = pgTable(
  "control_tower_provisioning_operations",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    idempotencyKey: text("idempotency_key").notNull(),
    partnerId: uuid("partner_id").references(() => controlTowerPartners.id, {
      onDelete: "restrict",
    }),
    customerId: uuid("customer_id").references(() => controlTowerCustomers.id, {
      onDelete: "restrict",
    }),
    status: text("status").notNull().default("submitted"),
    requestPayload: jsonb("request_payload")
      .$type<Record<string, unknown>>()
      .notNull(),
    attemptCount: integer("attempt_count").notNull().default(1),
    transitionVersion: integer("transition_version").notNull().default(1),
    lastError: text("last_error"),
    createdByUserId: text("created_by_user_id").notNull(),
    createdByEmail: text("created_by_email").notNull(),
    createdByRoleKey: text("created_by_role_key").notNull(),
    submittedAt: timestamp("submitted_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    ...timestamps(),
  },
  (table) => [
    uniqueIndex("control_tower_provisioning_partner_idempotency_uq").on(
      table.partnerId,
      table.idempotencyKey,
    ),
    index("control_tower_provisioning_partner_status_idx").on(
      table.partnerId,
      table.status,
    ),
    index("control_tower_provisioning_customer_idx").on(table.customerId),
    index("control_tower_provisioning_status_idx").on(table.status),
  ],
);

export const controlTowerProvisioningEvents = pgTable(
  "control_tower_provisioning_events",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    operationId: uuid("operation_id")
      .notNull()
      .references(() => controlTowerProvisioningOperations.id, {
        onDelete: "restrict",
      }),
    action: text("action").notNull(),
    fromStatus: text("from_status"),
    toStatus: text("to_status").notNull(),
    reason: text("reason").notNull(),
    actorUserId: text("actor_user_id").notNull(),
    actorEmail: text("actor_email").notNull(),
    actorRoleKey: text("actor_role_key").notNull(),
    partnerId: uuid("partner_id").references(() => controlTowerPartners.id, {
      onDelete: "restrict",
    }),
    metadata: jsonb("metadata")
      .$type<Record<string, unknown>>()
      .notNull()
      .default({}),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("control_tower_provisioning_events_operation_idx").on(
      table.operationId,
      table.createdAt,
    ),
    index("control_tower_provisioning_events_partner_idx").on(
      table.partnerId,
      table.createdAt,
    ),
  ],
);
