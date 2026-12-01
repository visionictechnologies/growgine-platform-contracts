import { createInsertSchema } from "drizzle-zod";
import {
  type AnyPgColumn,
  boolean,
  index,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { z } from "zod/v4";

const timestamps = () => ({
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
});

export const controlTowerProducts = pgTable(
  "control_tower_products",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    key: text("key").notNull(),
    name: text("name").notNull(),
    description: text("description"),
    category: text("category"),
    industry: text("industry"),
    domain: text("domain"),
    version: text("version"),
    sourceUrl: text("source_url"),
    status: text("status").notNull().default("draft"),
    ...timestamps(),
  },
  (table) => [uniqueIndex("control_tower_products_key_uq").on(table.key)],
);

export const controlTowerModules = pgTable(
  "control_tower_modules",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    key: text("key").notNull(),
    name: text("name").notNull(),
    description: text("description"),
    category: text("category"),
    version: text("version"),
    status: text("status").notNull().default("draft"),
    dependencies: jsonb("dependencies").$type<string[]>().notNull().default([]),
    permissions: jsonb("permissions").$type<string[]>().notNull().default([]),
    ...timestamps(),
  },
  (table) => [uniqueIndex("control_tower_modules_key_uq").on(table.key)],
);

export const controlTowerSubmodules = pgTable(
  "control_tower_submodules",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    moduleId: uuid("module_id")
      .notNull()
      .references(() => controlTowerModules.id, { onDelete: "restrict" }),
    key: text("key").notNull(),
    name: text("name").notNull(),
    description: text("description"),
    status: text("status").notNull().default("draft"),
    dependencies: jsonb("dependencies").$type<string[]>().notNull().default([]),
    ...timestamps(),
  },
  (table) => [
    uniqueIndex("control_tower_submodules_module_key_uq").on(
      table.moduleId,
      table.key,
    ),
    index("control_tower_submodules_module_idx").on(table.moduleId),
  ],
);

export const controlTowerProductModules = pgTable(
  "control_tower_product_modules",
  {
    productId: uuid("product_id")
      .notNull()
      .references(() => controlTowerProducts.id, { onDelete: "cascade" }),
    moduleId: uuid("module_id")
      .notNull()
      .references(() => controlTowerModules.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    primaryKey({
      name: "control_tower_product_modules_pk",
      columns: [table.productId, table.moduleId],
    }),
    index("control_tower_product_modules_module_idx").on(table.moduleId),
  ],
);

export const controlTowerPartners = pgTable(
  "control_tower_partners",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    name: text("name").notNull(),
    businessName: text("business_name"),
    contactEmail: text("contact_email"),
    tier: text("tier").notNull().default("standard"),
    parentPartnerId: uuid("parent_partner_id").references(
      (): AnyPgColumn => controlTowerPartners.id,
      { onDelete: "set null" },
    ),
    status: text("status").notNull().default("active"),
    ...timestamps(),
  },
  (table) => [
    index("control_tower_partners_parent_idx").on(table.parentPartnerId),
    index("control_tower_partners_status_idx").on(table.status),
    index("control_tower_partners_tier_idx").on(table.tier),
  ],
);

export const controlTowerCustomers = pgTable(
  "control_tower_customers",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    organizationName: text("organization_name").notNull(),
    contactName: text("contact_name"),
    contactEmail: text("contact_email"),
    customerType: text("customer_type").notNull().default("standard"),
    partnerId: uuid("partner_id").references(() => controlTowerPartners.id, {
      onDelete: "set null",
    }),
    notes: text("notes"),
    status: text("status").notNull().default("active"),
    ...timestamps(),
  },
  (table) => [
    index("control_tower_customers_partner_idx").on(table.partnerId),
    index("control_tower_customers_status_idx").on(table.status),
    index("control_tower_customers_type_idx").on(table.customerType),
  ],
);

export const controlTowerRoles = pgTable(
  "control_tower_roles",
  {
    key: text("key").primaryKey(),
    name: text("name").notNull(),
    description: text("description"),
    permissions: jsonb("permissions").$type<string[]>().notNull().default([]),
    isSystem: boolean("is_system").notNull().default(false),
    ...timestamps(),
  },
  (table) => [uniqueIndex("control_tower_roles_name_uq").on(table.name)],
);

export const controlTowerMemberships = pgTable(
  "control_tower_memberships",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    clerkUserId: text("clerk_user_id").notNull(),
    email: text("email").notNull(),
    displayName: text("display_name"),
    roleKey: text("role_key")
      .notNull()
      .references(() => controlTowerRoles.key, { onDelete: "restrict" }),
    partnerId: uuid("partner_id").references(() => controlTowerPartners.id, {
      onDelete: "restrict",
    }),
    status: text("status").notNull().default("active"),
    ...timestamps(),
  },
  (table) => [
    uniqueIndex("control_tower_memberships_clerk_user_uq").on(
      table.clerkUserId,
    ),
    uniqueIndex("control_tower_memberships_email_uq").on(table.email),
    index("control_tower_memberships_role_idx").on(table.roleKey),
    index("control_tower_memberships_partner_idx").on(table.partnerId),
  ],
);

export const controlTowerInvitations = pgTable(
  "control_tower_invitations",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    email: text("email").notNull(),
    roleKey: text("role_key")
      .notNull()
      .references(() => controlTowerRoles.key, { onDelete: "restrict" }),
    status: text("status").notNull().default("pending"),
    invitedByUserId: text("invited_by_user_id").notNull(),
    invitedByEmail: text("invited_by_email").notNull(),
    partnerId: uuid("partner_id").references(() => controlTowerPartners.id, {
      onDelete: "restrict",
    }),
    acceptedAt: timestamp("accepted_at", { withTimezone: true }),
    ...timestamps(),
  },
  (table) => [
    uniqueIndex("control_tower_invitations_email_uq").on(table.email),
    index("control_tower_invitations_status_idx").on(table.status),
    index("control_tower_invitations_partner_idx").on(table.partnerId),
  ],
);

export const controlTowerBootstrapClaims = pgTable(
  "control_tower_bootstrap_claims",
  {
    key: text("key").primaryKey(),
    claimedAt: timestamp("claimed_at", { withTimezone: true }),
    claimedClerkUserId: text("claimed_clerk_user_id"),
    claimedEmail: text("claimed_email"),
  },
);

export const controlTowerAuditEvents = pgTable(
  "control_tower_audit_events",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    actorUserId: text("actor_user_id").notNull(),
    actorEmail: text("actor_email").notNull(),
    action: text("action").notNull(),
    entityType: text("entity_type").notNull(),
    entityId: text("entity_id"),
    summary: text("summary").notNull(),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("control_tower_audit_created_idx").on(table.createdAt)],
);

export const insertControlTowerProductSchema = createInsertSchema(
  controlTowerProducts,
).omit({ id: true, createdAt: true, updatedAt: true });
export const insertControlTowerModuleSchema = createInsertSchema(
  controlTowerModules,
).omit({ id: true, createdAt: true, updatedAt: true });
export const insertControlTowerSubmoduleSchema = createInsertSchema(
  controlTowerSubmodules,
).omit({ id: true, createdAt: true, updatedAt: true });
export const insertControlTowerPartnerSchema = createInsertSchema(
  controlTowerPartners,
).omit({ id: true, createdAt: true, updatedAt: true });
export const insertControlTowerCustomerSchema = createInsertSchema(
  controlTowerCustomers,
).omit({ id: true, createdAt: true, updatedAt: true });
export const insertControlTowerRoleSchema = createInsertSchema(
  controlTowerRoles,
).omit({ createdAt: true, updatedAt: true });
export const insertControlTowerInvitationSchema = createInsertSchema(
  controlTowerInvitations,
).omit({ id: true, createdAt: true, updatedAt: true, acceptedAt: true });

export type InsertControlTowerProduct = z.infer<
  typeof insertControlTowerProductSchema
>;
export type ControlTowerProduct = typeof controlTowerProducts.$inferSelect;
export type InsertControlTowerModule = z.infer<
  typeof insertControlTowerModuleSchema
>;
export type ControlTowerModule = typeof controlTowerModules.$inferSelect;
export type InsertControlTowerSubmodule = z.infer<
  typeof insertControlTowerSubmoduleSchema
>;
export type ControlTowerSubmodule = typeof controlTowerSubmodules.$inferSelect;
export type InsertControlTowerPartner = z.infer<
  typeof insertControlTowerPartnerSchema
>;
export type ControlTowerPartner = typeof controlTowerPartners.$inferSelect;
export type InsertControlTowerCustomer = z.infer<
  typeof insertControlTowerCustomerSchema
>;
export type ControlTowerCustomer = typeof controlTowerCustomers.$inferSelect;
export type ControlTowerRole = typeof controlTowerRoles.$inferSelect;
export type ControlTowerMembership = typeof controlTowerMemberships.$inferSelect;
export type ControlTowerInvitation = typeof controlTowerInvitations.$inferSelect;
export type ControlTowerAuditEvent = typeof controlTowerAuditEvents.$inferSelect;
