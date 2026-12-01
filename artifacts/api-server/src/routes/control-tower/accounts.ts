import { asc, eq, inArray } from "drizzle-orm";
import { Router, type IRouter } from "express";
import {
  controlTowerAuditEvents,
  controlTowerCustomers,
  controlTowerEntitlementGrants,
  controlTowerPartners,
  controlTowerPlanVersions,
  db,
} from "@workspace/db";
import {
  CreateControlTowerCustomerBody,
  CreateControlTowerCustomerResponse,
  CreateControlTowerPartnerBody,
  CreateControlTowerPartnerResponse,
  ListControlTowerCustomersResponse,
  ListControlTowerPartnersResponse,
  UpdateControlTowerCustomerBody,
  UpdateControlTowerCustomerParams,
  UpdateControlTowerCustomerResponse,
  UpdateControlTowerPartnerBody,
  UpdateControlTowerPartnerParams,
  UpdateControlTowerPartnerResponse,
} from "@workspace/api-zod";
import {
  controlTowerActorFromResponse,
  createControlTowerAuditEvent,
  requireControlTowerPermission,
} from "../../lib/control-tower";
import {
  getGrantEffectiveStatus,
  hasReachedCustomerLimit,
} from "../../lib/entitlements";

const router: IRouter = Router();

function serializePartner(partner: typeof controlTowerPartners.$inferSelect) {
  return {
    ...partner,
    createdAt: partner.createdAt.toISOString(),
    updatedAt: partner.updatedAt.toISOString(),
  };
}

function serializeCustomer(customer: typeof controlTowerCustomers.$inferSelect) {
  return {
    ...customer,
    createdAt: customer.createdAt.toISOString(),
    updatedAt: customer.updatedAt.toISOString(),
  };
}

async function validParentChain(
  tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
  parentPartnerId: string | null,
  partnerBeingUpdated?: string,
): Promise<boolean> {
  const visited = new Set<string>();
  let cursor = parentPartnerId;
  while (cursor) {
    if (cursor === partnerBeingUpdated || visited.has(cursor)) return false;
    visited.add(cursor);
    const [parent] = await tx
      .select({
        id: controlTowerPartners.id,
        parentPartnerId: controlTowerPartners.parentPartnerId,
      })
      .from(controlTowerPartners)
      .where(eq(controlTowerPartners.id, cursor))
      .limit(1);
    if (!parent) return false;
    cursor = parent.parentPartnerId;
  }
  return true;
}

async function assertPartnerCustomerCapacity(
  tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
  partnerId: string,
) {
  const [partner] = await tx
    .select({ id: controlTowerPartners.id, status: controlTowerPartners.status })
    .from(controlTowerPartners)
    .where(eq(controlTowerPartners.id, partnerId))
    .for("update")
    .limit(1);
  if (!partner) throw new Error("The selected partner does not exist.");
  if (partner.status !== "active") {
    throw new Error("A suspended partner cannot receive new customer accounts.");
  }
  const grants = await tx
    .select()
    .from(controlTowerEntitlementGrants)
    .where(eq(controlTowerEntitlementGrants.partnerId, partnerId));
  const activeGrants = grants.filter(
    (grant) =>
      grant.planVersionId &&
      getGrantEffectiveStatus(grant) === "active",
  );
  const versionIds = [
    ...new Set(
      activeGrants
        .map((grant) => grant.planVersionId)
        .filter((id): id is string => !!id),
    ),
  ];
  const versions = versionIds.length
    ? await tx
        .select({
          id: controlTowerPlanVersions.id,
          customerLimit: controlTowerPlanVersions.customerLimit,
          status: controlTowerPlanVersions.status,
        })
        .from(controlTowerPlanVersions)
        .where(inArray(controlTowerPlanVersions.id, versionIds))
    : [];
  const capacity = versions
    .filter((version) => version.status !== "draft" && version.customerLimit !== null)
    .reduce<number | null>(
      (current, version) =>
        current === null
          ? version.customerLimit
          : Math.min(current, version.customerLimit!),
      null,
    );
  if (capacity === null) return;
  const existing = await tx
    .select({ id: controlTowerCustomers.id })
    .from(controlTowerCustomers)
    .where(eq(controlTowerCustomers.partnerId, partnerId));
  if (hasReachedCustomerLimit(existing.length, capacity)) {
    throw new Error(`This partner has reached its plan limit of ${capacity} customers.`);
  }
}

router.get(
  "/control-tower/partners",
  requireControlTowerPermission("partners:manage"),
  async (_req, res): Promise<void> => {
    const partners = await db
      .select()
      .from(controlTowerPartners)
      .orderBy(asc(controlTowerPartners.name));
    res.json(
      ListControlTowerPartnersResponse.parse(partners.map(serializePartner)),
    );
  },
);

router.post(
  "/control-tower/partners",
  requireControlTowerPermission("partners:manage"),
  async (req, res): Promise<void> => {
    const parsed = CreateControlTowerPartnerBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }
    const actor = controlTowerActorFromResponse(res);
    try {
      const partner = await db.transaction(async (tx) => {
        if (
          !(await validParentChain(tx, parsed.data.parentPartnerId ?? null))
        ) {
          throw new Error("The selected parent partner does not exist.");
        }
        const [created] = await tx
          .insert(controlTowerPartners)
          .values({
            ...parsed.data,
            contactEmail: parsed.data.contactEmail?.toLowerCase() ?? null,
            parentPartnerId: parsed.data.parentPartnerId ?? null,
          })
          .returning();
        await tx.insert(controlTowerAuditEvents).values(
          createControlTowerAuditEvent(
            actor,
            "partner.created",
            "partner",
            created.id,
            `Created the ${created.name} partner record.`,
          ),
        );
        return created;
      });
      res
        .status(201)
        .json(CreateControlTowerPartnerResponse.parse(serializePartner(partner)));
    } catch (error) {
      if (error instanceof Error && error.message.includes("parent partner")) {
        res.status(400).json({ error: error.message });
        return;
      }
      throw error;
    }
  },
);

router.patch(
  "/control-tower/partners/:id",
  requireControlTowerPermission("partners:manage"),
  async (req, res): Promise<void> => {
    const params = UpdateControlTowerPartnerParams.safeParse(req.params);
    const parsed = UpdateControlTowerPartnerBody.safeParse(req.body);
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }
    const actor = controlTowerActorFromResponse(res);
    const [current] = await db
      .select()
      .from(controlTowerPartners)
      .where(eq(controlTowerPartners.id, params.data.id))
      .limit(1);
    if (!current) {
      res.status(404).json({ error: "Partner not found." });
      return;
    }
    const nextParentId =
      parsed.data.parentPartnerId === undefined
        ? current.parentPartnerId
        : parsed.data.parentPartnerId;
    try {
      const partner = await db.transaction(async (tx) => {
        if (
          !(await validParentChain(tx, nextParentId, current.id))
        ) {
          throw new Error("The selected parent partner is invalid or would create a cycle.");
        }
        const [updated] = await tx
          .update(controlTowerPartners)
          .set({
            ...parsed.data,
            ...(parsed.data.contactEmail !== undefined
              ? {
                  contactEmail: parsed.data.contactEmail?.toLowerCase() ?? null,
                }
              : {}),
          })
          .where(eq(controlTowerPartners.id, current.id))
          .returning();
        await tx.insert(controlTowerAuditEvents).values(
          createControlTowerAuditEvent(
            actor,
            "partner.updated",
            "partner",
            updated.id,
            `Updated the ${updated.name} partner record.`,
          ),
        );
        return updated;
      });
      res.json(
        UpdateControlTowerPartnerResponse.parse(serializePartner(partner)),
      );
    } catch (error) {
      if (error instanceof Error && error.message.includes("parent partner")) {
        res.status(400).json({ error: error.message });
        return;
      }
      throw error;
    }
  },
);

router.get(
  "/control-tower/customers",
  requireControlTowerPermission("customers:manage"),
  async (_req, res): Promise<void> => {
    const customers = await db
      .select()
      .from(controlTowerCustomers)
      .orderBy(asc(controlTowerCustomers.organizationName));
    res.json(
      ListControlTowerCustomersResponse.parse(
        customers.map(serializeCustomer),
      ),
    );
  },
);

router.post(
  "/control-tower/customers",
  requireControlTowerPermission("customers:manage"),
  async (req, res): Promise<void> => {
    const parsed = CreateControlTowerCustomerBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }
    const actor = controlTowerActorFromResponse(res);
    try {
      const customer = await db.transaction(async (tx) => {
        if (parsed.data.partnerId) {
          await assertPartnerCustomerCapacity(tx, parsed.data.partnerId);
        }
        const [created] = await tx
          .insert(controlTowerCustomers)
          .values({
            ...parsed.data,
            contactEmail: parsed.data.contactEmail?.toLowerCase() ?? null,
            partnerId: parsed.data.partnerId ?? null,
            contactName: parsed.data.contactName ?? null,
            notes: parsed.data.notes ?? null,
          })
          .returning();
        await tx.insert(controlTowerAuditEvents).values(
          createControlTowerAuditEvent(
            actor,
            "customer.created",
            "customer",
            created.id,
            `Created the ${created.organizationName} customer record.`,
          ),
        );
        return created;
      });
      res
        .status(201)
        .json(CreateControlTowerCustomerResponse.parse(serializeCustomer(customer)));
    } catch (error) {
      if (error instanceof Error && error.message.includes("partner")) {
        res.status(409).json({ error: error.message });
        return;
      }
      if (error instanceof Error && error.message.includes("plan limit")) {
        res.status(409).json({ error: error.message });
        return;
      }
      throw error;
    }
  },
);

router.patch(
  "/control-tower/customers/:id",
  requireControlTowerPermission("customers:manage"),
  async (req, res): Promise<void> => {
    const params = UpdateControlTowerCustomerParams.safeParse(req.params);
    const parsed = UpdateControlTowerCustomerBody.safeParse(req.body);
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }
    const actor = controlTowerActorFromResponse(res);
    const [current] = await db
      .select()
      .from(controlTowerCustomers)
      .where(eq(controlTowerCustomers.id, params.data.id))
      .limit(1);
    if (!current) {
      res.status(404).json({ error: "Customer not found." });
      return;
    }
    if (parsed.data.partnerId) {
      const [partner] = await db
        .select({ id: controlTowerPartners.id })
        .from(controlTowerPartners)
        .where(eq(controlTowerPartners.id, parsed.data.partnerId))
        .limit(1);
      if (!partner) {
        res.status(400).json({ error: "The selected partner does not exist." });
        return;
      }
    }
    let customer: typeof controlTowerCustomers.$inferSelect | null;
    try {
      customer = await db.transaction(async (tx) => {
        const [locked] = await tx
          .select()
          .from(controlTowerCustomers)
          .where(eq(controlTowerCustomers.id, current.id))
          .for("update")
          .limit(1);
        if (!locked) return null;
        const nextPartnerId =
          parsed.data.partnerId === undefined ? locked.partnerId : parsed.data.partnerId;
        if (nextPartnerId && nextPartnerId !== locked.partnerId) {
          await assertPartnerCustomerCapacity(tx, nextPartnerId);
        }
        const [updated] = await tx
          .update(controlTowerCustomers)
          .set({
            ...parsed.data,
            ...(parsed.data.contactEmail !== undefined
              ? { contactEmail: parsed.data.contactEmail?.toLowerCase() ?? null }
              : {}),
          })
          .where(eq(controlTowerCustomers.id, locked.id))
          .returning();
        await tx.insert(controlTowerAuditEvents).values(
          createControlTowerAuditEvent(
            actor,
            "customer.updated",
            "customer",
            updated.id,
            `Updated the ${updated.organizationName} customer record.`,
          ),
        );
        return updated;
      });
    } catch (error) {
      if (error instanceof Error && (error.message.includes("partner") || error.message.includes("plan limit"))) {
        res.status(409).json({ error: error.message });
        return;
      }
      throw error;
    }
    if (!customer) {
      res.status(404).json({ error: "Customer not found." });
      return;
    }
    res.json(
      UpdateControlTowerCustomerResponse.parse(serializeCustomer(customer)),
    );
  },
);

export default router;
