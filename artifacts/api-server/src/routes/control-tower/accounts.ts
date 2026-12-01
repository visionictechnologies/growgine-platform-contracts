import { asc, eq, inArray } from "drizzle-orm";
import { Router, type IRouter } from "express";
import {
  controlTowerAuditEvents,
  controlTowerCustomerAccessControls,
  controlTowerCustomers,
  controlTowerPartners,
  controlTowerProvisioningOperations,
  db,
} from "@workspace/db";
import {
  CreateControlTowerCustomerBody,
  CreateControlTowerCustomerResponse,
  CreateControlTowerPartnerBody,
  CreateControlTowerPartnerResponse,
  ListControlTowerCustomersResponse,
  ListControlTowerPartnersResponse,
  TransitionControlTowerCustomerLifecycleBody,
  TransitionControlTowerCustomerLifecycleParams,
  TransitionControlTowerCustomerLifecycleResponse,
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
  getPartnerAncestorIds,
  requireControlTowerPermission,
} from "../../lib/control-tower";
import { assertPartnerCustomerCapacity } from "../../lib/customer-capacity";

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
    try {
      const partner = await db.transaction(async (tx) => {
        const candidateParentId =
          parsed.data.parentPartnerId === undefined
            ? current.parentPartnerId
            : parsed.data.parentPartnerId;
        const lockIds = new Set<string>([
          current.id,
          ...(await getPartnerAncestorIds(tx, current.id)),
          ...(candidateParentId
            ? [
                candidateParentId,
                ...(await getPartnerAncestorIds(tx, candidateParentId)),
              ]
            : []),
        ]);
        const lockedRows = await tx
          .select({ id: controlTowerPartners.id })
          .from(controlTowerPartners)
          .where(inArray(controlTowerPartners.id, [...lockIds]))
          .orderBy(asc(controlTowerPartners.id))
          .for("update");
        if (lockedRows.length !== lockIds.size) {
          throw new Error("The selected parent partner is invalid or would create a cycle.");
        }
        const [lockedCurrent] = await tx
          .select()
          .from(controlTowerPartners)
          .where(eq(controlTowerPartners.id, current.id))
          .limit(1);
        if (!lockedCurrent) {
          throw new Error("The partner record changed before it could be updated.");
        }
        const resolvedParentId =
          parsed.data.parentPartnerId === undefined
            ? lockedCurrent.parentPartnerId
            : parsed.data.parentPartnerId;
        if (
          !(await validParentChain(tx, resolvedParentId, current.id))
        ) {
          throw new Error("The selected parent partner is invalid or would create a cycle.");
        }
        const [updated] = await tx
          .update(controlTowerPartners)
          .set({
            ...parsed.data,
            parentPartnerId: resolvedParentId,
            ...(parsed.data.contactEmail !== undefined
              ? {
                  contactEmail: parsed.data.contactEmail?.toLowerCase() ?? null,
                }
              : {}),
          })
          .where(eq(controlTowerPartners.id, current.id))
          .returning();
        if (parsed.data.parentPartnerId !== undefined) {
          await assertPartnerCustomerCapacity(tx, updated.id, {
            additionalCustomers: 0,
          });
        }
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
        await tx.insert(controlTowerCustomerAccessControls).values({
          customerId: created.id,
          authority: "super_admin",
          changedByUserId: actor.userId,
          changedByEmail: actor.email,
          reason: "Customer record created.",
        });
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
    if (
      parsed.data.status !== undefined &&
      parsed.data.status !== current.status
    ) {
      res.status(400).json({
        error: "Use the provisioning lifecycle action to suspend or reactivate a customer with a reason.",
      });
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
          await assertPartnerCustomerCapacity(tx, nextPartnerId, {
            excludeCustomerId: locked.id,
            sourcePartnerId: locked.partnerId,
          });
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

router.patch(
  "/control-tower/customers/:id/lifecycle",
  requireControlTowerPermission("customers:manage"),
  async (req, res): Promise<void> => {
    const params = TransitionControlTowerCustomerLifecycleParams.safeParse(req.params);
    const parsed = TransitionControlTowerCustomerLifecycleBody.safeParse(req.body);
    if (!params.success || !parsed.success) {
      res.status(400).json({ error: parsed.error?.message ?? params.error?.message ?? "Invalid request." });
      return;
    }
    const actor = controlTowerActorFromResponse(res);
    const customer = await db.transaction(async (tx) => {
      const [current] = await tx
        .select()
        .from(controlTowerCustomers)
        .where(eq(controlTowerCustomers.id, params.data.id))
        .for("update")
        .limit(1);
      if (!current) return { error: "not_found" as const };
      if (parsed.data.action === "suspend" && current.status === "suspended") {
        return { error: "already_suspended" as const };
      }
      if (parsed.data.action === "reactivate" && current.status !== "suspended") {
        return { error: "not_suspended" as const };
      }
      const [operation] = await tx
        .select({ id: controlTowerProvisioningOperations.id })
        .from(controlTowerProvisioningOperations)
        .where(eq(controlTowerProvisioningOperations.customerId, current.id))
        .limit(1);
      if (operation) return { error: "use_provisioning" as const };
      const [control] = await tx
        .select()
        .from(controlTowerCustomerAccessControls)
        .where(eq(controlTowerCustomerAccessControls.customerId, current.id))
        .limit(1);
      const targetStatus =
        parsed.data.action === "suspend"
          ? "suspended"
          : control?.previousStatus === "active"
            ? "active"
            : "inactive";
      const [updated] = await tx
        .update(controlTowerCustomers)
        .set({ status: targetStatus })
        .where(eq(controlTowerCustomers.id, current.id))
        .returning();
      if (control) {
        await tx
          .update(controlTowerCustomerAccessControls)
          .set({
            authority: "super_admin",
            reason: parsed.data.reason,
            previousStatus:
              parsed.data.action === "suspend" ? current.status : null,
            changedByUserId: actor.userId,
            changedByEmail: actor.email,
            changedAt: new Date(),
          })
          .where(eq(controlTowerCustomerAccessControls.customerId, current.id));
      } else {
        await tx.insert(controlTowerCustomerAccessControls).values({
          customerId: current.id,
          authority: "super_admin",
          reason: parsed.data.reason,
          previousStatus:
            parsed.data.action === "suspend" ? current.status : null,
          changedByUserId: actor.userId,
          changedByEmail: actor.email,
        });
      }
      await tx.insert(controlTowerAuditEvents).values(
        createControlTowerAuditEvent(
          actor,
          parsed.data.action === "suspend"
            ? "customer.suspended"
            : "customer.reactivated",
          "customer",
          updated.id,
          parsed.data.action === "suspend"
            ? "Super Admin suspended a customer account."
            : "Super Admin reactivated a customer account.",
          {
            fromStatus: current.status,
            toStatus: targetStatus,
            reason: parsed.data.reason,
          },
        ),
      );
      return { customer: updated };
    });
    if ("error" in customer && customer.error) {
      const messages = {
        not_found: [404, "Customer not found."],
        already_suspended: [409, "Customer is already suspended."],
        not_suspended: [409, "Customer is not suspended."],
        use_provisioning: [409, "Use the onboarding operation lifecycle action for this customer."],
      } as const;
      const [status, message] = messages[customer.error];
      res.status(status).json({ error: message });
      return;
    }
    res.json(
      TransitionControlTowerCustomerLifecycleResponse.parse(
        serializeCustomer(customer.customer),
      ),
    );
  },
);

export default router;
