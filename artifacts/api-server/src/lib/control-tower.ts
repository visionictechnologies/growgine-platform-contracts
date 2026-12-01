import { clerkClient, getAuth } from "@clerk/express";
import { and, eq, inArray, isNull } from "drizzle-orm";
import type { Request, RequestHandler } from "express";
import {
  controlTowerAuditEvents,
  controlTowerBootstrapClaims,
  controlTowerInvitations,
  controlTowerMemberships,
  controlTowerModules,
  controlTowerProductModules,
  controlTowerProducts,
  controlTowerPartners,
  controlTowerRoles,
  db,
} from "@workspace/db";

export interface ControlTowerIdentity {
  userId: string;
  email: string;
  displayName: string | null;
}

export interface ControlTowerActor extends ControlTowerIdentity {
  membershipId: string;
  roleKey: string;
  roleName: string;
  permissions: string[];
  partnerId: string | null;
}

export function controlTowerPermissionDenial(
  actor: Pick<ControlTowerActor, "partnerId" | "permissions">,
  permission: string,
): "scope" | "permission" | null {
  const partnerPortalPermission = permission.startsWith("partner_portal:");
  const isGlobalSuperAdmin =
    !actor.partnerId && actor.permissions.includes("*");
  if (
    (actor.partnerId && !partnerPortalPermission) ||
    (!actor.partnerId && partnerPortalPermission && !isGlobalSuperAdmin)
  ) {
    return "scope";
  }
  if (!actor.permissions.includes("*") && !actor.permissions.includes(permission)) {
    return "permission";
  }
  return null;
}

const defaultProducts = [
  {
    key: "growgine-ai",
    name: "Growgine AI",
    description: "Existing business operating system for growth and AI-enabled operations.",
    category: "Business operating system",
    industry: "Cross-industry",
    domain: "Business growth",
    version: null,
    sourceUrl:
      "https://github.com/visionictechnologies/Growgine-AI-Powered-Business-OS",
    status: "registered",
  },
  {
    key: "ashraya-buildos",
    name: "Ashraya BuildOS",
    description: "Existing construction operating system for project delivery and operations.",
    category: "Construction operating system",
    industry: "Construction",
    domain: "Construction delivery",
    version: null,
    sourceUrl:
      "https://github.com/visionictechnologies/Ashraya-Construction-Operating-System",
    status: "registered",
  },
  {
    key: "growdine",
    name: "Growdine",
    description: "Planned product; the application has not been built yet.",
    category: null,
    industry: null,
    domain: null,
    version: null,
    sourceUrl: "https://github.com/visionictechnologies/growdine",
    status: "planned",
  },
];

const defaultModules = [
  {
    key: "gai-crm",
    name: "CRM",
    description: "Company and contact relationship workflows.",
    category: "Growth",
    productKey: "growgine-ai",
  },
  {
    key: "gai-lead-management",
    name: "Lead management",
    description: "Lead capture, qualification, and lifecycle workflows.",
    category: "Growth",
    productKey: "growgine-ai",
  },
  {
    key: "gai-sales-pipeline",
    name: "Sales pipeline",
    description: "Sales opportunity and follow-up workflows.",
    category: "Sales",
    productKey: "growgine-ai",
  },
  {
    key: "gai-campaigns",
    name: "Campaigns and marketing automation",
    description: "Campaign planning and marketing automation.",
    category: "Marketing",
    productKey: "growgine-ai",
  },
  {
    key: "gai-whatsapp",
    name: "WhatsApp automation",
    description: "WhatsApp business messaging workflows.",
    category: "Communications",
    productKey: "growgine-ai",
  },
  {
    key: "gai-genie",
    name: "Genie AI",
    description: "AI-assisted knowledge and business workflows.",
    category: "AI",
    productKey: "growgine-ai",
  },
  {
    key: "acos-projects-boq",
    name: "Projects and BOQ",
    description: "Construction project planning and bill-of-quantities workflows.",
    category: "Construction",
    productKey: "ashraya-buildos",
  },
  {
    key: "acos-procurement",
    name: "Procurement and materials",
    description: "Procurement and construction material workflows.",
    category: "Construction",
    productKey: "ashraya-buildos",
  },
  {
    key: "acos-site-operations",
    name: "Site operations",
    description: "Site progress and daily operations workflows.",
    category: "Construction",
    productKey: "ashraya-buildos",
  },
  {
    key: "acos-workforce",
    name: "Workforce and payroll",
    description: "Workforce, attendance, and payroll workflows.",
    category: "Construction",
    productKey: "ashraya-buildos",
  },
  {
    key: "acos-vendor-client",
    name: "Vendor and client operations",
    description: "Vendor and client-facing project workflows.",
    category: "Construction",
    productKey: "ashraya-buildos",
  },
];

const defaultRoles = [
  {
    key: "super_admin",
    name: "Super Admin",
    description: "Full Control Tower access.",
    permissions: ["*"],
    isSystem: true,
  },
  {
    key: "product_manager",
    name: "Product Manager",
    description: "Manage the product and module registry.",
    permissions: ["registry:read", "registry:manage", "audit:read"],
    isSystem: false,
  },
  {
    key: "partner_manager",
    name: "Partner Manager",
    description: "Manage partner and customer organization records.",
    permissions: [
      "registry:read",
      "partners:manage",
      "customers:manage",
      "audit:read",
    ],
    isSystem: false,
  },
  {
    key: "partner_admin",
    name: "Partner Administrator",
    description: "Manage onboarding for the assigned partner and its downstream customers.",
    permissions: ["partner_portal:read", "partner_portal:manage"],
    isSystem: true,
  },
  {
    key: "auditor",
    name: "Auditor",
    description: "Read registry information and audit history.",
    permissions: ["registry:read", "audit:read"],
    isSystem: false,
  },
];

let seedPromise: Promise<void> | null = null;

export async function ensureControlTowerSeedData(): Promise<void> {
  if (!seedPromise) {
    seedPromise = db
      .transaction(async (tx) => {
        await tx
          .insert(controlTowerRoles)
          .values(defaultRoles)
          .onConflictDoNothing();
        await tx
          .insert(controlTowerProducts)
          .values(defaultProducts)
          .onConflictDoNothing();
        await tx
          .insert(controlTowerModules)
          .values(
            defaultModules.map((module) => ({
              key: module.key,
              name: module.name,
              description: module.description,
              category: module.category,
              version: null,
              status: "registered",
              dependencies: [],
              permissions: [],
            })),
          )
          .onConflictDoNothing();

        const products = await tx
          .select({ id: controlTowerProducts.id, key: controlTowerProducts.key })
          .from(controlTowerProducts);
        const modules = await tx
          .select({ id: controlTowerModules.id, key: controlTowerModules.key })
          .from(controlTowerModules);
        const productByKey = new Map(products.map((row) => [row.key, row.id]));
        const moduleByKey = new Map(modules.map((row) => [row.key, row.id]));
        const associations = defaultModules.flatMap((module) => {
          const productId = productByKey.get(module.productKey);
          const moduleId = moduleByKey.get(module.key);
          return productId && moduleId ? [{ productId, moduleId }] : [];
        });
        if (associations.length > 0) {
          await tx
            .insert(controlTowerProductModules)
            .values(associations)
            .onConflictDoNothing();
        }
        await tx
          .insert(controlTowerBootstrapClaims)
          .values({ key: "initial_super_admin" })
          .onConflictDoNothing();
      })
      .catch((error) => {
        seedPromise = null;
        throw error;
      });
  }
  await seedPromise;
}

export async function getVerifiedControlTowerIdentity(
  req: Request,
): Promise<ControlTowerIdentity | null> {
  const { userId } = getAuth(req);
  if (!userId) return null;

  const user = await clerkClient.users.getUser(userId);
  const primaryEmail = user.emailAddresses.find(
    (entry) => entry.id === user.primaryEmailAddressId,
  );
  if (!primaryEmail || primaryEmail.verification?.status !== "verified") {
    return null;
  }

  const displayName =
    [user.firstName, user.lastName].filter(Boolean).join(" ").trim() ||
    user.username ||
    null;
  return {
    userId,
    email: primaryEmail.emailAddress.trim().toLowerCase(),
    displayName,
  };
}

async function claimInitialAdmin(
  tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
  identity: ControlTowerIdentity,
): Promise<void> {
  const bootstrapEmail = process.env.CONTROL_TOWER_FIRST_ADMIN_EMAIL
    ?.trim()
    .toLowerCase();
  if (!bootstrapEmail || identity.email !== bootstrapEmail) return;

  const [claim] = await tx
    .select()
    .from(controlTowerBootstrapClaims)
    .where(eq(controlTowerBootstrapClaims.key, "initial_super_admin"))
    .for("update");
  if (!claim || claim.claimedAt) return;

  const [existingByUserId] = await tx
    .select()
    .from(controlTowerMemberships)
    .where(eq(controlTowerMemberships.clerkUserId, identity.userId))
    .limit(1);
  const [existingByEmail] = await tx
    .select()
    .from(controlTowerMemberships)
    .where(eq(controlTowerMemberships.email, identity.email))
    .limit(1);
  if (existingByEmail && existingByEmail.clerkUserId !== identity.userId) return;

  if (existingByUserId) {
    await tx
      .update(controlTowerMemberships)
      .set({
        email: identity.email,
        displayName: identity.displayName,
        roleKey: "super_admin",
        partnerId: null,
        status: "active",
      })
      .where(eq(controlTowerMemberships.id, existingByUserId.id));
  } else {
    await tx.insert(controlTowerMemberships).values({
      clerkUserId: identity.userId,
      email: identity.email,
      displayName: identity.displayName,
      roleKey: "super_admin",
      status: "active",
    });
  }

  await tx
    .update(controlTowerBootstrapClaims)
    .set({
      claimedAt: new Date(),
      claimedClerkUserId: identity.userId,
      claimedEmail: identity.email,
    })
    .where(
      and(
        eq(controlTowerBootstrapClaims.key, "initial_super_admin"),
        isNull(controlTowerBootstrapClaims.claimedAt),
      ),
    );
}

async function claimInvitation(
  tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
  identity: ControlTowerIdentity,
): Promise<void> {
  const [existing] = await tx
    .select()
    .from(controlTowerMemberships)
    .where(eq(controlTowerMemberships.clerkUserId, identity.userId))
    .limit(1);
  if (existing) return;

  const [invitation] = await tx
    .select()
    .from(controlTowerInvitations)
    .where(
      and(
        eq(controlTowerInvitations.email, identity.email),
        eq(controlTowerInvitations.status, "pending"),
      ),
    )
    .limit(1);
  if (!invitation || invitation.roleKey === "super_admin") return;

  const [emailOwner] = await tx
    .select()
    .from(controlTowerMemberships)
    .where(eq(controlTowerMemberships.email, identity.email))
    .limit(1);
  if (emailOwner) return;

  await tx.insert(controlTowerMemberships).values({
    clerkUserId: identity.userId,
    email: identity.email,
    displayName: identity.displayName,
    roleKey: invitation.roleKey,
    partnerId: invitation.partnerId,
    status: "active",
  });
  await tx
    .update(controlTowerInvitations)
    .set({ status: "accepted", acceptedAt: new Date() })
    .where(eq(controlTowerInvitations.id, invitation.id));
}

export async function resolveControlTowerActor(
  identity: ControlTowerIdentity,
): Promise<ControlTowerActor | null> {
  await ensureControlTowerSeedData();
  return db.transaction(async (tx) => {
    await claimInitialAdmin(tx, identity);
    await claimInvitation(tx, identity);
    const [membership] = await tx
      .select()
      .from(controlTowerMemberships)
      .where(eq(controlTowerMemberships.clerkUserId, identity.userId))
      .limit(1);
    if (!membership || membership.status !== "active") return null;

    const [role] = await tx
      .select()
      .from(controlTowerRoles)
      .where(eq(controlTowerRoles.key, membership.roleKey))
      .limit(1);
    if (!role) return null;

    return {
      ...identity,
      membershipId: membership.id,
      roleKey: role.key,
      roleName: role.name,
      permissions: role.permissions,
      partnerId: membership.partnerId,
    };
  });
}

type ControlTowerTransaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

export async function getPartnerScopeIds(
  tx: ControlTowerTransaction,
  rootPartnerId: string,
): Promise<string[]> {
  const partners = await tx
    .select({
      id: controlTowerPartners.id,
      parentPartnerId: controlTowerPartners.parentPartnerId,
    })
    .from(controlTowerPartners);
  const children = new Map<string, string[]>();
  for (const partner of partners) {
    if (!partner.parentPartnerId) continue;
    const siblings = children.get(partner.parentPartnerId) ?? [];
    siblings.push(partner.id);
    children.set(partner.parentPartnerId, siblings);
  }
  const scope = new Set<string>();
  const queue = [rootPartnerId];
  while (queue.length) {
    const current = queue.shift()!;
    if (scope.has(current)) continue;
    scope.add(current);
    queue.push(...(children.get(current) ?? []));
  }
  return [...scope];
}

export async function getPartnerAncestorIds(
  tx: ControlTowerTransaction,
  partnerId: string,
): Promise<string[]> {
  const partners = await tx
    .select({
      id: controlTowerPartners.id,
      parentPartnerId: controlTowerPartners.parentPartnerId,
    })
    .from(controlTowerPartners);
  const byId = new Map(partners.map((partner) => [partner.id, partner]));
  const ancestors: string[] = [];
  const visited = new Set<string>([partnerId]);
  let current = byId.get(partnerId)?.parentPartnerId ?? null;
  while (current && !visited.has(current)) {
    visited.add(current);
    ancestors.push(current);
    current = byId.get(current)?.parentPartnerId ?? null;
  }
  return ancestors;
}

export function requireControlTowerPermission(
  permission: string,
): RequestHandler {
  return async (req, res, next): Promise<void> => {
    try {
      const identity = await getVerifiedControlTowerIdentity(req);
      if (!identity) {
        res.status(401).json({ error: "A verified signed-in account is required." });
        return;
      }
      const actor = await resolveControlTowerActor(identity);
      if (!actor) {
        res.status(403).json({ error: "Control Tower access has not been granted." });
        return;
      }
      const denial = controlTowerPermissionDenial(actor, permission);
      if (denial === "scope") {
        res.status(403).json({ error: "This Control Tower area is outside your assigned scope." });
        return;
      }
      if (actor.partnerId && permission.startsWith("partner_portal:")) {
        const scopeIds = await db.transaction(async (tx) => [
          actor.partnerId!,
          ...(await getPartnerAncestorIds(tx, actor.partnerId!)),
        ]);
        const partners = await db
          .select({ id: controlTowerPartners.id, status: controlTowerPartners.status })
          .from(controlTowerPartners)
          .where(inArray(controlTowerPartners.id, scopeIds));
        if (
          partners.length !== scopeIds.length ||
          partners.some((partner) => partner.status !== "active")
        ) {
          res.status(403).json({ error: "The assigned partner or a parent partner is suspended." });
          return;
        }
      }
      if (denial === "permission") {
        res.status(403).json({ error: "You do not have permission to perform this action." });
        return;
      }
      res.locals.controlTowerActor = actor;
      next();
    } catch (error) {
      next(error);
    }
  };
}

export function controlTowerActorFromResponse(
  res: Parameters<RequestHandler>[1],
): ControlTowerActor {
  return res.locals.controlTowerActor as ControlTowerActor;
}

export function createControlTowerAuditEvent(
  actor: ControlTowerActor,
  action: string,
  entityType: string,
  entityId: string | null,
  summary: string,
  metadata: Record<string, unknown> = {},
): typeof controlTowerAuditEvents.$inferInsert {
  return {
    actorUserId: actor.userId,
    actorEmail: actor.email,
    action,
    entityType,
    entityId,
    summary,
    metadata,
  };
}
