import { and, asc, eq, inArray, lte, or, sql } from "drizzle-orm";
import { Router, type IRouter } from "express";
import {
  controlTowerCustomers,
  controlTowerEntitlementEvents,
  controlTowerEntitlementGrants,
  controlTowerModules,
  controlTowerPartners,
  controlTowerPlanItems,
  controlTowerPlanVersions,
  controlTowerProductModules,
  controlTowerProducts,
  controlTowerSubmodules,
  controlTowerAuditEvents,
  db,
} from "@workspace/db";
import {
  CreateControlTowerEntitlementBody,
  CreateControlTowerEntitlementResponse,
  GetControlTowerAccountEntitlementsParams,
  GetControlTowerAccountEntitlementsResponse,
  ListControlTowerEntitlementHistoryParams,
  ListControlTowerEntitlementHistoryResponse,
  ListControlTowerEntitlementsQueryParams,
  ListControlTowerEntitlementsResponse,
  ResolveControlTowerEntitlementsQueryParams,
  ResolveControlTowerEntitlementsResponse,
  TransitionControlTowerEntitlementBody,
  TransitionControlTowerEntitlementParams,
  TransitionControlTowerEntitlementResponse,
} from "@workspace/api-zod";
import {
  controlTowerActorFromResponse,
  createControlTowerAuditEvent,
  requireControlTowerPermission,
} from "../../lib/control-tower";
import {
  getGrantEffectiveStatus,
  planVersionEligibleForScope,
  resolveEntitlement,
  transitionEntitlementStatus,
  type EntitlementGrantSnapshot,
  type EntitlementPlanSnapshot,
  type EntitlementScope,
} from "../../lib/entitlements";

const router: IRouter = Router();

async function loadScope(
  scopeType: "partner" | "customer",
  scopeId: string,
): Promise<EntitlementScope | null> {
  if (scopeType === "partner") {
    const [partner] = await db
      .select({
        id: controlTowerPartners.id,
        status: controlTowerPartners.status,
        tier: controlTowerPartners.tier,
      })
      .from(controlTowerPartners)
      .where(eq(controlTowerPartners.id, scopeId))
      .limit(1);
    return partner
      ? { type: "partner", id: partner.id, status: partner.status, tier: partner.tier }
      : null;
  }
  const [customer] = await db
    .select({
      id: controlTowerCustomers.id,
      status: controlTowerCustomers.status,
      partnerId: controlTowerCustomers.partnerId,
      customerType: controlTowerCustomers.customerType,
    })
    .from(controlTowerCustomers)
    .where(eq(controlTowerCustomers.id, scopeId))
    .limit(1);
  if (!customer) return null;
  const [partner] = customer.partnerId
    ? await db
        .select({
          status: controlTowerPartners.status,
          tier: controlTowerPartners.tier,
        })
        .from(controlTowerPartners)
        .where(eq(controlTowerPartners.id, customer.partnerId))
        .limit(1)
    : [];
  return {
    type: "customer",
    id: customer.id,
    status: customer.status,
    partnerId: customer.partnerId,
    partnerStatus: partner?.status ?? null,
    partnerTier: partner?.tier ?? null,
    customerType: customer.customerType,
  };
}

function grantScope(
  grant: typeof controlTowerEntitlementGrants.$inferSelect,
): { scopeType: "partner" | "customer"; scopeId: string } {
  if (grant.customerId) return { scopeType: "customer", scopeId: grant.customerId };
  return { scopeType: "partner", scopeId: grant.partnerId! };
}

function serializeGrant(
  grant: typeof controlTowerEntitlementGrants.$inferSelect,
  now = new Date(),
) {
  const scope = grantScope(grant);
  return {
    id: grant.id,
    scopeType: scope.scopeType,
    scopeId: scope.scopeId,
    grantingPartnerId: grant.grantingPartnerId,
    productId: grant.productId,
    moduleId: grant.moduleId,
    submoduleId: grant.submoduleId,
    planVersionId: grant.planVersionId,
    source: grant.source,
    status: grant.status,
    startsAt: grant.startsAt.toISOString(),
    expiresAt: grant.expiresAt?.toISOString() ?? null,
    idempotencyKey: grant.idempotencyKey,
    version: grant.version,
    grantedByEmail: grant.grantedByEmail,
    reason: grant.reason,
    createdAt: grant.createdAt.toISOString(),
    updatedAt: grant.updatedAt.toISOString(),
    effectiveStatus: getGrantEffectiveStatus(grant, now),
  };
}

function eventState(
  grant: typeof controlTowerEntitlementGrants.$inferSelect,
) {
  return {
    scope: grant.customerId
      ? { type: "customer", id: grant.customerId }
      : { type: "partner", id: grant.partnerId },
    grantingPartnerId: grant.grantingPartnerId,
    productId: grant.productId,
    moduleId: grant.moduleId,
    submoduleId: grant.submoduleId,
    planVersionId: grant.planVersionId,
    source: grant.source,
    status: grant.status,
    startsAt: grant.startsAt.toISOString(),
    expiresAt: grant.expiresAt?.toISOString() ?? null,
    version: grant.version,
  };
}

async function recordDueGrantExpirations(
  scope: EntitlementScope,
  actor: ReturnType<typeof controlTowerActorFromResponse>,
) {
  const now = new Date();
  const accountScope =
    scope.type === "partner"
      ? eq(controlTowerEntitlementGrants.partnerId, scope.id)
      : scope.partnerId
        ? or(
            eq(controlTowerEntitlementGrants.customerId, scope.id),
            eq(controlTowerEntitlementGrants.partnerId, scope.partnerId),
          )
        : eq(controlTowerEntitlementGrants.customerId, scope.id);

  await db.transaction(async (tx) => {
    const dueGrants = await tx
      .select()
      .from(controlTowerEntitlementGrants)
      .where(
        and(
          accountScope,
          lte(controlTowerEntitlementGrants.expiresAt, now),
          or(
            eq(controlTowerEntitlementGrants.status, "active"),
            eq(controlTowerEntitlementGrants.status, "scheduled"),
          ),
        ),
      )
      .for("update");

    for (const current of dueGrants) {
      const [expired] = await tx
        .update(controlTowerEntitlementGrants)
        .set({
          status: "expired",
          version: sql`${controlTowerEntitlementGrants.version} + 1`,
        })
        .where(
          and(
            eq(controlTowerEntitlementGrants.id, current.id),
            eq(controlTowerEntitlementGrants.version, current.version),
            or(
              eq(controlTowerEntitlementGrants.status, "active"),
              eq(controlTowerEntitlementGrants.status, "scheduled"),
            ),
          ),
        )
        .returning();
      if (!expired) continue;

      const reason = "Expiry recorded during entitlement evaluation.";
      await tx.insert(controlTowerEntitlementEvents).values({
        grantId: expired.id,
        actorUserId: actor.userId,
        actorEmail: actor.email,
        action: "grant.expired",
        reason,
        beforeState: eventState(current),
        afterState: eventState(expired),
      });
      await tx.insert(controlTowerAuditEvents).values(
        createControlTowerAuditEvent(
          actor,
          "entitlement.expired",
          "entitlement",
          expired.id,
          "Access grant expired at its configured time.",
          { reason, version: expired.version },
        ),
      );
    }
  });
}

async function loadResolutionInputs(scope: EntitlementScope) {
  const relevantGrants =
    scope.type === "partner"
      ? await db
          .select()
          .from(controlTowerEntitlementGrants)
          .where(eq(controlTowerEntitlementGrants.partnerId, scope.id))
      : await db
          .select()
          .from(controlTowerEntitlementGrants)
          .where(
            scope.partnerId
              ? or(
                  eq(controlTowerEntitlementGrants.customerId, scope.id),
                  eq(controlTowerEntitlementGrants.partnerId, scope.partnerId),
                )
              : eq(controlTowerEntitlementGrants.customerId, scope.id),
          );
  const versionIds = [
    ...new Set(
      relevantGrants
        .map((grant) => grant.planVersionId)
        .filter((id): id is string => !!id),
    ),
  ];
  const versions = versionIds.length
    ? await db
        .select()
        .from(controlTowerPlanVersions)
        .where(inArray(controlTowerPlanVersions.id, versionIds))
    : [];
  const products = await db
    .select({
      id: controlTowerProducts.id,
      status: controlTowerProducts.status,
    })
    .from(controlTowerProducts);
  const moduleRows = await db
    .select({
      id: controlTowerModules.id,
      key: controlTowerModules.key,
      status: controlTowerModules.status,
      dependencies: controlTowerModules.dependencies,
      productId: controlTowerProductModules.productId,
    })
    .from(controlTowerModules)
    .leftJoin(
      controlTowerProductModules,
      eq(controlTowerProductModules.moduleId, controlTowerModules.id),
    );
  const moduleMap = new Map<
    string,
    {
      id: string;
      key: string;
      status: string;
      dependencies: string[];
      productIds: string[];
    }
  >();
  for (const row of moduleRows) {
    const current = moduleMap.get(row.id) ?? {
      id: row.id,
      key: row.key,
      status: row.status,
      dependencies: row.dependencies,
      productIds: [],
    };
    if (row.productId) current.productIds.push(row.productId);
    moduleMap.set(row.id, current);
  }
  const submodules = await db
    .select({
      id: controlTowerSubmodules.id,
      key: controlTowerSubmodules.key,
      moduleId: controlTowerSubmodules.moduleId,
      status: controlTowerSubmodules.status,
      dependencies: controlTowerSubmodules.dependencies,
    })
    .from(controlTowerSubmodules);
  const plans: EntitlementPlanSnapshot[] = versions.map((version) => ({
    id: version.id,
    status: version.status,
    userLimit: version.userLimit,
    branchLimit: version.branchLimit,
    customerLimit: version.customerLimit,
    usageLimits: version.usageLimits,
    allowedPartnerTiers: version.allowedPartnerTiers,
    allowedCustomerTypes: version.allowedCustomerTypes,
  }));
  return {
    grants: relevantGrants as EntitlementGrantSnapshot[],
    plans,
    products,
    modules: [...moduleMap.values()],
    submodules,
  };
}

async function loadSinglePlanVersion(
  executor: Parameters<Parameters<typeof db.transaction>[0]>[0],
  planVersionId: string,
  scope: EntitlementScope,
) {
  const [version] = await executor
    .select()
    .from(controlTowerPlanVersions)
    .where(eq(controlTowerPlanVersions.id, planVersionId))
    .for("update")
    .limit(1);
  if (!version) return { error: "Plan version not found." as const };
  if (version.status !== "approved") {
    return { error: "Only approved plan versions can be granted." as const };
  }
  if (!planVersionEligibleForScope(version, scope)) {
    return { error: "This plan version is not available to the selected account." as const };
  }
  const items = await executor
    .select()
    .from(controlTowerPlanItems)
    .where(eq(controlTowerPlanItems.planVersionId, version.id))
    .orderBy(asc(controlTowerPlanItems.productId));
  if (items.length === 0) return { error: "The plan version has no included capabilities." as const };
  return { version, items };
}

router.get(
  "/control-tower/entitlements",
  requireControlTowerPermission("entitlements:read"),
  async (req, res): Promise<void> => {
    const parsed = ListControlTowerEntitlementsQueryParams.safeParse(req.query);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }
    const scope = await loadScope(parsed.data.scopeType, parsed.data.scopeId);
    if (!scope) {
      res.status(404).json({ error: "Account not found." });
      return;
    }
    await recordDueGrantExpirations(
      scope,
      controlTowerActorFromResponse(res),
    );
    const grants =
      parsed.data.scopeType === "partner"
        ? await db
            .select()
            .from(controlTowerEntitlementGrants)
            .where(eq(controlTowerEntitlementGrants.partnerId, parsed.data.scopeId))
            .orderBy(asc(controlTowerEntitlementGrants.createdAt))
        : await db
            .select()
            .from(controlTowerEntitlementGrants)
            .where(eq(controlTowerEntitlementGrants.customerId, parsed.data.scopeId))
            .orderBy(asc(controlTowerEntitlementGrants.createdAt));
    res.json(
      ListControlTowerEntitlementsResponse.parse(
        grants.map((grant) => serializeGrant(grant)),
      ),
    );
  },
);

router.post(
  "/control-tower/entitlements",
  requireControlTowerPermission("entitlements:manage"),
  async (req, res): Promise<void> => {
    const parsed = CreateControlTowerEntitlementBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }
    const actor = controlTowerActorFromResponse(res);
    const scope = await loadScope(parsed.data.scopeType, parsed.data.scopeId);
    if (!scope) {
      res.status(404).json({ error: "Account not found." });
      return;
    }
    if (scope.status !== "active") {
      res.status(409).json({ error: "Entitlements cannot be granted to a suspended account." });
      return;
    }
    if (parsed.data.source === "partner") {
      res.status(403).json({
        error: "Partner-issued grants are disabled until partner identity and tenant scope are implemented.",
      });
      return;
    }
    if (parsed.data.grantingPartnerId) {
      res.status(400).json({ error: "A granting partner is accepted only for a verified partner-issued grant." });
      return;
    }
    if (
      (parsed.data.source === "trial" || parsed.data.source === "temporary") &&
      !parsed.data.expiresAt
    ) {
      res.status(400).json({ error: "Trial and temporary access require an expiry date." });
      return;
    }
    const startsAt = parsed.data.startsAt;
    const expiresAt = parsed.data.expiresAt ?? null;
    if (expiresAt && expiresAt <= startsAt) {
      res.status(400).json({ error: "Expiry must be after the start time." });
      return;
    }
    const status = startsAt.getTime() > Date.now() ? "scheduled" : "active";

    try {
      const created = await db.transaction(async (tx) => {
        let currentScope: EntitlementScope;
        if (parsed.data.scopeType === "partner") {
          const [partner] = await tx
            .select({
              id: controlTowerPartners.id,
              status: controlTowerPartners.status,
              tier: controlTowerPartners.tier,
            })
            .from(controlTowerPartners)
            .where(eq(controlTowerPartners.id, scope.id))
            .for("update")
            .limit(1);
          if (!partner) throw new Error("Account not found.");
          currentScope = {
            type: "partner",
            id: partner.id,
            status: partner.status,
            tier: partner.tier,
          };
        } else {
          const [customer] = await tx
            .select({
              id: controlTowerCustomers.id,
              status: controlTowerCustomers.status,
              partnerId: controlTowerCustomers.partnerId,
              customerType: controlTowerCustomers.customerType,
            })
            .from(controlTowerCustomers)
            .where(eq(controlTowerCustomers.id, scope.id))
            .for("update")
            .limit(1);
          if (!customer) throw new Error("Account not found.");
          const [partner] = customer.partnerId
            ? await tx
                .select({
                  status: controlTowerPartners.status,
                  tier: controlTowerPartners.tier,
                })
                .from(controlTowerPartners)
                .where(eq(controlTowerPartners.id, customer.partnerId))
                .for("update")
                .limit(1)
            : [];
          currentScope = {
            type: "customer",
            id: customer.id,
            status: customer.status,
            partnerId: customer.partnerId,
            partnerStatus: partner?.status ?? null,
            partnerTier: partner?.tier ?? null,
            customerType: customer.customerType,
          };
        }
        if (currentScope.status !== "active") {
          throw new Error("Entitlements cannot be granted to a suspended account.");
        }
        let items: Array<{
          productId: string;
          moduleId: string | null;
          submoduleId: string | null;
        }>;
        let planVersionId: string | null = null;
        if (parsed.data.planVersionId) {
          if (parsed.data.source !== "plan") {
            throw new Error("A plan version requires the plan grant source.");
          }
          if (
            parsed.data.productId ||
            parsed.data.moduleId ||
            parsed.data.submoduleId
          ) {
            throw new Error("Choose either a plan version or a direct product/module grant.");
          }
          const plan = await loadSinglePlanVersion(
            tx,
            parsed.data.planVersionId,
            currentScope,
          );
          if ("error" in plan) throw new Error(plan.error);
          planVersionId = plan.version.id;
          items = plan.items.map((item) => ({
            productId: item.productId,
            moduleId: item.moduleId,
            submoduleId: item.submoduleId,
          }));
        } else {
          if (parsed.data.source === "plan") {
            throw new Error("A plan grant must reference an approved plan version.");
          }
          if (!parsed.data.productId) {
            throw new Error("A direct grant must identify a product.");
          }
          if (parsed.data.submoduleId && !parsed.data.moduleId) {
            throw new Error("A submodule grant must also identify its module.");
          }
          items = [
            {
              productId: parsed.data.productId,
              moduleId: parsed.data.moduleId ?? null,
              submoduleId: parsed.data.submoduleId ?? null,
            },
          ];
        }

        const seen = new Set<string>();
        for (const item of items) {
          const signature = `${item.productId}:${item.moduleId ?? ""}:${item.submoduleId ?? ""}`;
          if (seen.has(signature)) throw new Error("The grant contains duplicate plan items.");
          seen.add(signature);
          const [product] = await tx
            .select({ id: controlTowerProducts.id, status: controlTowerProducts.status })
            .from(controlTowerProducts)
            .where(eq(controlTowerProducts.id, item.productId))
            .limit(1);
          if (!product || product.status !== "registered") {
            throw new Error("Only registered products can receive grants.");
          }
          if (item.moduleId) {
            const [module] = await tx
              .select({ id: controlTowerModules.id, status: controlTowerModules.status })
              .from(controlTowerModules)
              .innerJoin(
                controlTowerProductModules,
                eq(controlTowerProductModules.moduleId, controlTowerModules.id),
              )
              .where(
                and(
                  eq(controlTowerModules.id, item.moduleId),
                  eq(controlTowerProductModules.productId, item.productId),
                ),
              )
              .limit(1);
            if (!module || module.status !== "registered") {
              throw new Error("Only registered modules associated with the product can receive grants.");
            }
          }
          if (item.submoduleId) {
            const [submodule] = await tx
              .select({
                id: controlTowerSubmodules.id,
                status: controlTowerSubmodules.status,
              })
              .from(controlTowerSubmodules)
              .where(
                and(
                  eq(controlTowerSubmodules.id, item.submoduleId),
                  eq(controlTowerSubmodules.moduleId, item.moduleId!),
                ),
              )
              .limit(1);
            if (!submodule || submodule.status !== "registered") {
              throw new Error("Only registered submodules under the selected module can receive grants.");
            }
          }
        }

        const inserted = await tx
          .insert(controlTowerEntitlementGrants)
          .values(
            items.map((item, index) => ({
              customerId: parsed.data.scopeType === "customer" ? currentScope.id : null,
              partnerId: parsed.data.scopeType === "partner" ? currentScope.id : null,
              grantingPartnerId: null,
              productId: item.productId,
              moduleId: item.moduleId,
              submoduleId: item.submoduleId,
              planVersionId,
              source: parsed.data.source,
              status,
              startsAt,
              expiresAt,
              idempotencyKey:
                items.length === 1
                  ? parsed.data.idempotencyKey
                  : `${parsed.data.idempotencyKey}:${index + 1}`,
              grantedByUserId: actor.userId,
              grantedByEmail: actor.email,
              reason: parsed.data.reason,
            })),
          )
          .returning();
        await tx.insert(controlTowerEntitlementEvents).values(
          inserted.map((grant) => ({
            grantId: grant.id,
            actorUserId: actor.userId,
            actorEmail: actor.email,
            action: "grant.created",
            reason: parsed.data.reason,
            beforeState: null,
            afterState: eventState(grant),
          })),
        );
        await tx.insert(controlTowerAuditEvents).values(
          createControlTowerAuditEvent(
            actor,
            "entitlement.granted",
            "entitlement",
            inserted[0]?.id ?? null,
            `Granted ${inserted.length} product/module entitlement${inserted.length === 1 ? "" : "s"}.`,
            {
              scopeType: parsed.data.scopeType,
              scopeId: currentScope.id,
              source: parsed.data.source,
              planVersionId,
              grantCount: inserted.length,
              reason: parsed.data.reason,
            },
          ),
        );
        return inserted;
      });
      res.status(201).json(
        CreateControlTowerEntitlementResponse.parse(
          created.map((grant) => serializeGrant(grant)),
        ),
      );
    } catch (error) {
      if (error instanceof Error && error.message === "Account not found.") {
        res.status(404).json({ error: error.message });
        return;
      }
      if (
        error instanceof Error &&
        (error.message.includes("suspended account") ||
          error.message.includes("not available"))
      ) {
        res.status(409).json({ error: error.message });
        return;
      }
      if (
        typeof error === "object" &&
        error !== null &&
        "code" in error &&
        error.code === "23505"
      ) {
        res.status(409).json({ error: "An entitlement grant with this idempotency key already exists." });
        return;
      }
      if (error instanceof Error && error.message.includes("approved plan")) {
        res.status(409).json({ error: error.message });
        return;
      }
      if (error instanceof Error && error.message === "Plan version not found.") {
        res.status(404).json({ error: error.message });
        return;
      }
      if (
        error instanceof Error &&
        (error.message.includes("grant") ||
          error.message.includes("registered") ||
          error.message.includes("product") ||
          error.message.includes("module") ||
          error.message.includes("expiry") ||
          error.message.includes("duplicate") ||
          error.message.includes("plan"))
      ) {
        res.status(400).json({ error: error.message });
        return;
      }
      throw error;
    }
  },
);

router.post(
  "/control-tower/entitlements/:id/transitions",
  requireControlTowerPermission("entitlements:manage"),
  async (req, res): Promise<void> => {
    const params = TransitionControlTowerEntitlementParams.safeParse(req.params);
    const parsed = TransitionControlTowerEntitlementBody.safeParse(req.body);
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }
    const actor = controlTowerActorFromResponse(res);
    try {
      const updated = await db.transaction(async (tx) => {
        const [current] = await tx
          .select()
          .from(controlTowerEntitlementGrants)
          .where(eq(controlTowerEntitlementGrants.id, params.data.id))
          .for("update")
          .limit(1);
        if (!current) return null;
        const next = transitionEntitlementStatus(
          current,
          parsed.data.status,
          parsed.data.expectedVersion,
        );
        const [grant] = await tx
          .update(controlTowerEntitlementGrants)
          .set({ status: next.status, version: next.version })
          .where(
            and(
              eq(controlTowerEntitlementGrants.id, current.id),
              eq(controlTowerEntitlementGrants.version, parsed.data.expectedVersion),
            ),
          )
          .returning();
        if (!grant) throw new Error("stale_entitlement_version");
        await tx.insert(controlTowerEntitlementEvents).values({
          grantId: grant.id,
          actorUserId: actor.userId,
          actorEmail: actor.email,
          action: `grant.${next.status}`,
          reason: parsed.data.reason,
          beforeState: eventState(current),
          afterState: eventState(grant),
        });
        await tx.insert(controlTowerAuditEvents).values(
          createControlTowerAuditEvent(
            actor,
            `entitlement.${next.status}`,
            "entitlement",
            grant.id,
            `Changed entitlement access to ${next.status}.`,
            { reason: parsed.data.reason, version: next.version },
          ),
        );
        return grant;
      });
      if (!updated) {
        res.status(404).json({ error: "Entitlement grant not found." });
        return;
      }
      res.json(
        TransitionControlTowerEntitlementResponse.parse(
          serializeGrant(updated),
        ),
      );
    } catch (error) {
      if (error instanceof Error && error.message === "stale_entitlement_version") {
        res.status(409).json({ error: "This grant changed in another session. Reload it before retrying." });
        return;
      }
      if (
        error instanceof Error &&
        (error.message === "terminal_entitlement_state" ||
          error.message === "invalid_entitlement_transition")
      ) {
        res.status(409).json({ error: "That entitlement state change is not allowed." });
        return;
      }
      throw error;
    }
  },
);

router.get(
  "/control-tower/entitlements/:id/history",
  requireControlTowerPermission("entitlements:read"),
  async (req, res): Promise<void> => {
    const params = ListControlTowerEntitlementHistoryParams.safeParse(req.params);
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }
    const [grant] = await db
      .select({ id: controlTowerEntitlementGrants.id })
      .from(controlTowerEntitlementGrants)
      .where(eq(controlTowerEntitlementGrants.id, params.data.id))
      .limit(1);
    if (!grant) {
      res.status(404).json({ error: "Entitlement grant not found." });
      return;
    }
    const history = await db
      .select()
      .from(controlTowerEntitlementEvents)
      .where(eq(controlTowerEntitlementEvents.grantId, grant.id))
      .orderBy(asc(controlTowerEntitlementEvents.createdAt));
    res.json(
      ListControlTowerEntitlementHistoryResponse.parse(
        history.map((event) => ({
          id: event.id,
          grantId: event.grantId,
          actorEmail: event.actorEmail,
          action: event.action,
          reason: event.reason,
          beforeState: event.beforeState,
          afterState: event.afterState,
          createdAt: event.createdAt.toISOString(),
        })),
      ),
    );
  },
);

router.get(
  "/control-tower/accounts/:accountType/:accountId/entitlements",
  requireControlTowerPermission("entitlements:read"),
  async (req, res): Promise<void> => {
    const parsed = GetControlTowerAccountEntitlementsParams.safeParse(req.params);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }
    const scope = await loadScope(parsed.data.accountType, parsed.data.accountId);
    if (!scope) {
      res.status(404).json({ error: "Account not found." });
      return;
    }
    await recordDueGrantExpirations(scope, controlTowerActorFromResponse(res));
    const inputs = await loadResolutionInputs(scope);
    const productRows = await db
      .select({
        id: controlTowerProducts.id,
        key: controlTowerProducts.key,
        name: controlTowerProducts.name,
      })
      .from(controlTowerProducts)
      .orderBy(asc(controlTowerProducts.name));
    const moduleRows = await db
      .select({
        id: controlTowerModules.id,
        key: controlTowerModules.key,
        name: controlTowerModules.name,
        productId: controlTowerProductModules.productId,
      })
      .from(controlTowerModules)
      .innerJoin(
        controlTowerProductModules,
        eq(controlTowerProductModules.moduleId, controlTowerModules.id),
      )
      .orderBy(asc(controlTowerModules.name));

    const products = productRows.map((product) => {
      const productDecision = resolveEntitlement({
        scope,
        productId: product.id,
        ...inputs,
      });
      const modules = moduleRows
        .filter((module) => module.productId === product.id)
        .map((module) => {
          const decision = resolveEntitlement({
            scope,
            productId: product.id,
            moduleId: module.id,
            ...inputs,
          });
          return {
            moduleId: module.id,
            key: module.key,
            name: module.name,
            allowed: decision.allowed,
            reason: decision.reason,
          };
        });
      return {
        productId: product.id,
        key: product.key,
        name: product.name,
        allowed: productDecision.allowed,
        reason: productDecision.reason,
        modules,
      };
    });

    res.json(
      GetControlTowerAccountEntitlementsResponse.parse({
        accountType: parsed.data.accountType,
        accountId: scope.id,
        accountStatus: scope.status,
        evaluatedAt: new Date().toISOString(),
        products,
      }),
    );
  },
);

router.get(
  "/control-tower/entitlements/resolve",
  requireControlTowerPermission("entitlements:read"),
  async (req, res): Promise<void> => {
    const parsed = ResolveControlTowerEntitlementsQueryParams.safeParse(req.query);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }
    if (parsed.data.submoduleId && !parsed.data.moduleId) {
      res.status(400).json({ error: "A submodule access check must also identify its module." });
      return;
    }
    const scope = await loadScope(parsed.data.scopeType, parsed.data.scopeId);
    if (!scope) {
      res.status(404).json({ error: "Account not found." });
      return;
    }
    await recordDueGrantExpirations(
      scope,
      controlTowerActorFromResponse(res),
    );
    const inputs = await loadResolutionInputs(scope);
    const decision = resolveEntitlement({
      scope,
      productId: parsed.data.productId,
      moduleId: parsed.data.moduleId,
      submoduleId: parsed.data.submoduleId,
      ...inputs,
    });
    const response = {
      ...decision,
      scopeType: parsed.data.scopeType,
      scopeId: parsed.data.scopeId,
      productId: parsed.data.productId,
      moduleId: parsed.data.moduleId ?? null,
      submoduleId: parsed.data.submoduleId ?? null,
    };
    res.json(ResolveControlTowerEntitlementsResponse.parse(response));
  },
);

export default router;
