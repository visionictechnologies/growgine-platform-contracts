import { and, asc, desc, eq } from "drizzle-orm";
import { Router, type IRouter } from "express";
import {
  controlTowerAuditEvents,
  controlTowerModules,
  controlTowerPlanItems,
  controlTowerPlanVersions,
  controlTowerPlans,
  controlTowerProductModules,
  controlTowerProducts,
  controlTowerSubmodules,
  db,
} from "@workspace/db";
import {
  ApproveControlTowerPlanVersionBody,
  ApproveControlTowerPlanVersionParams,
  ApproveControlTowerPlanVersionResponse,
  CreateControlTowerPlanBody,
  CreateControlTowerPlanResponse,
  CreateControlTowerPlanVersionBody,
  CreateControlTowerPlanVersionParams,
  CreateControlTowerPlanVersionResponse,
  ListControlTowerPlanVersionsParams,
  ListControlTowerPlanVersionsResponse,
  ListControlTowerPlansResponse,
  RetireControlTowerPlanVersionBody,
  RetireControlTowerPlanVersionParams,
  RetireControlTowerPlanVersionResponse,
  RetireControlTowerPlanBody,
  RetireControlTowerPlanParams,
  RetireControlTowerPlanResponse,
} from "@workspace/api-zod";
import {
  controlTowerActorFromResponse,
  createControlTowerAuditEvent,
  requireControlTowerPermission,
} from "../../lib/control-tower";

const router: IRouter = Router();

type PlanVersionInput = {
  description?: string | null;
  limits: {
    userLimit: number | null;
    branchLimit: number | null;
    customerLimit: number | null;
    usageLimits: Record<string, number>;
  };
  allowedPartnerTiers: string[];
  allowedCustomerTypes: string[];
  items: Array<{
    productId: string;
    moduleId: string | null;
    submoduleId: string | null;
    includedFeatures: string[];
  }>;
};

function serializeVersion(
  version: typeof controlTowerPlanVersions.$inferSelect,
  items: typeof controlTowerPlanItems.$inferSelect[],
) {
  return {
    id: version.id,
    planId: version.planId,
    version: version.version,
    status: version.status,
    description: version.description,
    limits: {
      userLimit: version.userLimit,
      branchLimit: version.branchLimit,
      customerLimit: version.customerLimit,
      usageLimits: version.usageLimits,
    },
    allowedPartnerTiers: version.allowedPartnerTiers,
    allowedCustomerTypes: version.allowedCustomerTypes,
    items: items.map((item) => ({
      productId: item.productId,
      moduleId: item.moduleId,
      submoduleId: item.submoduleId,
      includedFeatures: item.includedFeatures,
    })),
    approvedAt: version.approvedAt?.toISOString() ?? null,
    createdAt: version.createdAt.toISOString(),
    updatedAt: version.updatedAt.toISOString(),
  };
}

async function getVersionWithItems(
  version: typeof controlTowerPlanVersions.$inferSelect,
  executor: typeof db = db,
) {
  const items = await executor
    .select()
    .from(controlTowerPlanItems)
    .where(eq(controlTowerPlanItems.planVersionId, version.id))
    .orderBy(asc(controlTowerPlanItems.productId));
  return serializeVersion(version, items);
}

async function getPlanWithLatestVersion(
  plan: typeof controlTowerPlans.$inferSelect,
) {
  const [latest] = await db
    .select()
    .from(controlTowerPlanVersions)
    .where(eq(controlTowerPlanVersions.planId, plan.id))
    .orderBy(desc(controlTowerPlanVersions.version))
    .limit(1);
  return {
    ...plan,
    latestVersion: latest ? await getVersionWithItems(latest) : null,
    createdAt: plan.createdAt.toISOString(),
    updatedAt: plan.updatedAt.toISOString(),
  };
}

async function validatePlanItems(
  tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
  items: PlanVersionInput["items"],
  requireRegistered: boolean,
): Promise<string | null> {
  const seen = new Set<string>();
  const includedModules = new Set<string>();
  const selectedSubmodules = new Set<string>();
  const loadedModules = new Map<string, { key: string; dependencies: string[] }>();
  const loadedSubmodules = new Map<
    string,
    { key: string; dependencies: string[]; moduleId: string }
  >();
  for (const item of items) {
    const signature = `${item.productId}:${item.moduleId ?? ""}:${item.submoduleId ?? ""}`;
    if (seen.has(signature)) return "Plan items cannot contain duplicate product/module entries.";
    seen.add(signature);

    const [product] = await tx
      .select({ id: controlTowerProducts.id, status: controlTowerProducts.status })
      .from(controlTowerProducts)
      .where(eq(controlTowerProducts.id, item.productId))
      .limit(1);
    if (!product || (requireRegistered && product.status !== "registered")) {
      return "Every plan item must reference an available product.";
    }
    if (!item.moduleId) {
      if (item.submoduleId) return "A submodule plan item must also name its module.";
      continue;
    }
    const [module] = await tx
      .select({
        id: controlTowerModules.id,
        key: controlTowerModules.key,
        status: controlTowerModules.status,
        dependencies: controlTowerModules.dependencies,
      })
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
    if (!module || (requireRegistered && module.status !== "registered")) {
      return "Every module must be registered for the selected product.";
    }
    if (!item.submoduleId) {
      includedModules.add(`${item.productId}:${module.id}`);
    }
    loadedModules.set(`${item.productId}:${module.id}`, {
      key: module.key,
      dependencies: module.dependencies,
    });
    if (item.submoduleId) {
      const [submodule] = await tx
        .select({
          id: controlTowerSubmodules.id,
          key: controlTowerSubmodules.key,
          status: controlTowerSubmodules.status,
          dependencies: controlTowerSubmodules.dependencies,
        })
        .from(controlTowerSubmodules)
        .where(
          and(
            eq(controlTowerSubmodules.id, item.submoduleId),
            eq(controlTowerSubmodules.moduleId, item.moduleId),
          ),
        )
        .limit(1);
      if (!submodule || (requireRegistered && submodule.status !== "registered")) {
        return "Every submodule must be registered under its selected module.";
      }
      selectedSubmodules.add(`${item.productId}:${module.id}:${submodule.id}`);
      loadedSubmodules.set(`${item.productId}:${module.id}:${submodule.id}`, {
        key: submodule.key,
        dependencies: submodule.dependencies,
        moduleId: module.id,
      });
    }
  }
  if (requireRegistered) {
    for (const [selection, module] of loadedModules) {
      const productId = selection.split(":")[0];
      for (const dependencyKey of module.dependencies) {
        const dependency = [...loadedModules.entries()].find(
          ([key, candidate]) =>
            key.startsWith(`${productId}:`) && candidate.key === dependencyKey,
        );
        if (!dependency || !includedModules.has(dependency[0])) {
          return `Plan module ${module.key} requires included module ${dependencyKey}.`;
        }
      }
    }
    for (const [selection, submodule] of loadedSubmodules) {
      const [productId, moduleId] = selection.split(":");
      const parentModuleIncluded = includedModules.has(`${productId}:${moduleId}`);
      if (parentModuleIncluded) continue;
      for (const dependencyKey of submodule.dependencies) {
        const dependency = [...loadedSubmodules.entries()].find(
          ([key, candidate]) =>
            key.startsWith(`${productId}:${moduleId}:`) &&
            candidate.key === dependencyKey,
        );
        if (!dependency || !selectedSubmodules.has(dependency[0])) {
          return `Plan submodule ${submodule.key} requires included submodule ${dependencyKey}.`;
        }
      }
    }
  }
  return null;
}

async function insertPlanVersion(
  tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
  planId: string,
  versionNumber: number,
  input: PlanVersionInput,
  actor: ReturnType<typeof controlTowerActorFromResponse>,
) {
  const [version] = await tx
    .insert(controlTowerPlanVersions)
    .values({
      planId,
      version: versionNumber,
      status: "draft",
      description: input.description ?? null,
      userLimit: input.limits.userLimit,
      branchLimit: input.limits.branchLimit,
      customerLimit: input.limits.customerLimit,
      usageLimits: input.limits.usageLimits,
      allowedPartnerTiers: input.allowedPartnerTiers,
      allowedCustomerTypes: input.allowedCustomerTypes,
      createdByUserId: actor.userId,
      createdByEmail: actor.email,
    })
    .returning();
  const rows = await tx
    .insert(controlTowerPlanItems)
    .values(
      input.items.map((item) => ({
        planVersionId: version.id,
        productId: item.productId,
        moduleId: item.moduleId,
        submoduleId: item.submoduleId,
        includedFeatures: item.includedFeatures,
      })),
    )
    .returning();
  return serializeVersion(version, rows);
}

router.get(
  "/control-tower/plans",
  requireControlTowerPermission("plans:read"),
  async (_req, res): Promise<void> => {
    const plans = await db
      .select()
      .from(controlTowerPlans)
      .orderBy(asc(controlTowerPlans.name));
    const results = await Promise.all(plans.map(getPlanWithLatestVersion));
    res.json(ListControlTowerPlansResponse.parse(results));
  },
);

router.post(
  "/control-tower/plans",
  requireControlTowerPermission("plans:manage"),
  async (req, res): Promise<void> => {
    const parsed = CreateControlTowerPlanBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }
    const actor = controlTowerActorFromResponse(res);
    try {
      const plan = await db.transaction(async (tx) => {
        const invalidItems = await validatePlanItems(
          tx,
          parsed.data.version.items,
          false,
        );
        if (invalidItems) throw new Error(invalidItems);
        const [created] = await tx
          .insert(controlTowerPlans)
          .values({
            key: parsed.data.key,
            name: parsed.data.name,
            description: parsed.data.description ?? null,
            status: "draft",
            createdByUserId: actor.userId,
            createdByEmail: actor.email,
          })
          .returning();
        const version = await insertPlanVersion(
          tx,
          created.id,
          1,
          parsed.data.version,
          actor,
        );
        await tx.insert(controlTowerAuditEvents).values(
          createControlTowerAuditEvent(
            actor,
            "plan.created",
            "plan",
            created.id,
            `Created the ${created.name} draft plan.`,
            { version: 1 },
          ),
        );
        return { plan: created, version };
      });
      res.status(201).json(
        CreateControlTowerPlanResponse.parse({
          ...plan.plan,
          latestVersion: plan.version,
          createdAt: plan.plan.createdAt.toISOString(),
          updatedAt: plan.plan.updatedAt.toISOString(),
        }),
      );
    } catch (error) {
      if (
        typeof error === "object" &&
        error !== null &&
        "code" in error &&
        error.code === "23505"
      ) {
        res.status(409).json({ error: "A plan with this key already exists." });
        return;
      }
      if (error instanceof Error && error.message.includes("plan item")) {
        res.status(400).json({ error: error.message });
        return;
      }
      if (error instanceof Error && error.message.includes("module")) {
        res.status(400).json({ error: error.message });
        return;
      }
      throw error;
    }
  },
);

router.get(
  "/control-tower/plans/:id/versions",
  requireControlTowerPermission("plans:read"),
  async (req, res): Promise<void> => {
    const params = ListControlTowerPlanVersionsParams.safeParse(req.params);
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }
    const [plan] = await db
      .select({ id: controlTowerPlans.id })
      .from(controlTowerPlans)
      .where(eq(controlTowerPlans.id, params.data.id))
      .limit(1);
    if (!plan) {
      res.status(404).json({ error: "Plan not found." });
      return;
    }
    const versions = await db
      .select()
      .from(controlTowerPlanVersions)
      .where(eq(controlTowerPlanVersions.planId, plan.id))
      .orderBy(desc(controlTowerPlanVersions.version));
    const results = await Promise.all(versions.map((version) => getVersionWithItems(version)));
    res.json(ListControlTowerPlanVersionsResponse.parse(results));
  },
);

router.post(
  "/control-tower/plans/:id/versions",
  requireControlTowerPermission("plans:manage"),
  async (req, res): Promise<void> => {
    const params = CreateControlTowerPlanVersionParams.safeParse(req.params);
    const parsed = CreateControlTowerPlanVersionBody.safeParse(req.body);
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
      const version = await db.transaction(async (tx) => {
        const [plan] = await tx
          .select()
          .from(controlTowerPlans)
          .where(eq(controlTowerPlans.id, params.data.id))
          .for("update")
          .limit(1);
        if (!plan) throw new Error("Plan not found.");
        if (plan.status === "retired") throw new Error("Retired plans cannot be versioned.");
        const invalidItems = await validatePlanItems(tx, parsed.data.items, false);
        if (invalidItems) throw new Error(invalidItems);
        const existingVersions = await tx
          .select({ version: controlTowerPlanVersions.version })
          .from(controlTowerPlanVersions)
          .where(eq(controlTowerPlanVersions.planId, plan.id));
        const nextVersion =
          Math.max(0, ...existingVersions.map((item) => item.version)) + 1;
        const createdVersion = await insertPlanVersion(
          tx,
          plan.id,
          nextVersion,
          parsed.data,
          actor,
        );
        await tx.insert(controlTowerAuditEvents).values(
          createControlTowerAuditEvent(
            actor,
            "plan.version.created",
            "plan",
            plan.id,
            `Created draft version ${nextVersion} of ${plan.name}.`,
            { version: nextVersion },
          ),
        );
        return createdVersion;
      });
      res
        .status(201)
        .json(CreateControlTowerPlanVersionResponse.parse(version));
    } catch (error) {
      if (error instanceof Error && error.message === "Plan not found.") {
        res.status(404).json({ error: error.message });
        return;
      }
      if (error instanceof Error && error.message.includes("plan item")) {
        res.status(400).json({ error: error.message });
        return;
      }
      if (error instanceof Error && error.message.includes("module")) {
        res.status(400).json({ error: error.message });
        return;
      }
      if (error instanceof Error && error.message.includes("Retired plans")) {
        res.status(409).json({ error: error.message });
        return;
      }
      throw error;
    }
  },
);

router.post(
  "/control-tower/plans/:id/retire",
  requireControlTowerPermission("plans:approve"),
  async (req, res): Promise<void> => {
    const params = RetireControlTowerPlanParams.safeParse(req.params);
    const parsed = RetireControlTowerPlanBody.safeParse(req.body);
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }
    const actor = controlTowerActorFromResponse(res);
    const result = await db.transaction(async (tx) => {
      const [plan] = await tx
        .select()
        .from(controlTowerPlans)
        .where(eq(controlTowerPlans.id, params.data.id))
        .for("update")
        .limit(1);
      if (!plan) return { kind: "not_found" as const };
      if (plan.status === "retired") return { kind: "retired" as const };
      await tx
        .update(controlTowerPlanVersions)
        .set({ status: "retired" })
        .where(eq(controlTowerPlanVersions.planId, plan.id));
      const [retiredPlan] = await tx
        .update(controlTowerPlans)
        .set({ status: "retired" })
        .where(eq(controlTowerPlans.id, plan.id))
        .returning();
      await tx.insert(controlTowerAuditEvents).values(
        createControlTowerAuditEvent(
          actor,
          "plan.retired",
          "plan",
          plan.id,
          `Retired ${plan.name} from future entitlement grants. Existing grants remain unchanged.`,
          { reason: parsed.data.reason },
        ),
      );
      return { kind: "ok" as const, plan: retiredPlan };
    });
    if (result.kind === "not_found") {
      res.status(404).json({ error: "Plan not found." });
      return;
    }
    if (result.kind === "retired") {
      res.status(409).json({ error: "Plan is already retired." });
      return;
    }
    res.json(
      RetireControlTowerPlanResponse.parse(
        await getPlanWithLatestVersion(result.plan),
      ),
    );
  },
);

router.post(
  "/control-tower/plan-versions/:id/approve",
  requireControlTowerPermission("plans:approve"),
  async (req, res): Promise<void> => {
    const params = ApproveControlTowerPlanVersionParams.safeParse(req.params);
    const parsed = ApproveControlTowerPlanVersionBody.safeParse(req.body);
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
      const version = await db.transaction(async (tx) => {
        const [current] = await tx
          .select()
          .from(controlTowerPlanVersions)
          .where(eq(controlTowerPlanVersions.id, params.data.id))
          .for("update")
          .limit(1);
        if (!current) throw new Error("Plan version not found.");
        if (current.status !== "draft") {
          throw new Error("Only draft plan versions can be approved.");
        }
        const items = await tx
          .select()
          .from(controlTowerPlanItems)
          .where(eq(controlTowerPlanItems.planVersionId, current.id));
        const invalidItems = await validatePlanItems(tx, items, true);
        if (invalidItems) throw new Error(invalidItems);
        const [approved] = await tx
          .update(controlTowerPlanVersions)
          .set({
            status: "approved",
            approvedByUserId: actor.userId,
            approvedByEmail: actor.email,
            approvedAt: new Date(),
          })
          .where(
            and(
              eq(controlTowerPlanVersions.id, current.id),
              eq(controlTowerPlanVersions.status, "draft"),
            ),
          )
          .returning();
        await tx
          .update(controlTowerPlans)
          .set({ status: "active" })
          .where(eq(controlTowerPlans.id, current.planId));
        await tx.insert(controlTowerAuditEvents).values(
          createControlTowerAuditEvent(
            actor,
            "plan.version.approved",
            "plan_version",
            approved.id,
            `Approved version ${approved.version} for entitlement grants. This does not enable billing or public sale.`,
            { reason: parsed.data.reason, version: approved.version },
          ),
        );
        return { approved, items };
      });
      res.json(
        ApproveControlTowerPlanVersionResponse.parse(
          serializeVersion(version.approved, version.items),
        ),
      );
    } catch (error) {
      if (error instanceof Error && error.message === "Plan version not found.") {
        res.status(404).json({ error: error.message });
        return;
      }
      if (error instanceof Error && error.message.includes("Only draft")) {
        res.status(409).json({ error: error.message });
        return;
      }
      if (error instanceof Error && error.message.includes("plan item")) {
        res.status(400).json({ error: error.message });
        return;
      }
      if (error instanceof Error && error.message.includes("module")) {
        res.status(400).json({ error: error.message });
        return;
      }
      throw error;
    }
  },
);

router.post(
  "/control-tower/plan-versions/:id/retire",
  requireControlTowerPermission("plans:approve"),
  async (req, res): Promise<void> => {
    const params = RetireControlTowerPlanVersionParams.safeParse(req.params);
    const parsed = RetireControlTowerPlanVersionBody.safeParse(req.body);
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }
    const actor = controlTowerActorFromResponse(res);
    const result = await db.transaction(async (tx) => {
      const [current] = await tx
        .select()
        .from(controlTowerPlanVersions)
        .where(eq(controlTowerPlanVersions.id, params.data.id))
        .for("update")
        .limit(1);
      if (!current) return null;
      if (current.status === "retired") return { conflict: true as const };
      const [retired] = await tx
        .update(controlTowerPlanVersions)
        .set({ status: "retired" })
        .where(eq(controlTowerPlanVersions.id, current.id))
        .returning();
      const [plan] = await tx
        .select()
        .from(controlTowerPlans)
        .where(eq(controlTowerPlans.id, current.planId));
      const [otherApproved] = await tx
        .select({ id: controlTowerPlanVersions.id })
        .from(controlTowerPlanVersions)
        .where(
          and(
            eq(controlTowerPlanVersions.planId, current.planId),
            eq(controlTowerPlanVersions.status, "approved"),
          ),
        )
        .limit(1);
      if (!otherApproved) {
        await tx
          .update(controlTowerPlans)
          .set({ status: "draft" })
          .where(eq(controlTowerPlans.id, current.planId));
      }
      await tx.insert(controlTowerAuditEvents).values(
        createControlTowerAuditEvent(
          actor,
          "plan.version.retired",
          "plan_version",
          retired.id,
          `Retired version ${retired.version} of ${plan?.name ?? "the plan"} from new grants. Existing grants remain unchanged.`,
          { reason: parsed.data.reason, version: retired.version },
        ),
      );
      const items = await tx
        .select()
        .from(controlTowerPlanItems)
        .where(eq(controlTowerPlanItems.planVersionId, retired.id));
      return { retired, items };
    });
    if (!result) {
      res.status(404).json({ error: "Plan version not found." });
      return;
    }
    if ("conflict" in result) {
      res.status(409).json({ error: "Plan version is already retired." });
      return;
    }
    res.json(
      RetireControlTowerPlanVersionResponse.parse(
        serializeVersion(result.retired, result.items),
      ),
    );
  },
);

export default router;
