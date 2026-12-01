import { and, eq, inArray } from "drizzle-orm";
import { Router, type IRouter } from "express";
import {
  controlTowerAuditEvents,
  controlTowerBrandingPolicies,
  controlTowerModules,
  controlTowerPartnerCatalogEntries,
  controlTowerPartners,
  controlTowerProductModules,
  controlTowerProducts,
  controlTowerSubmodules,
  db,
  type PartnerBrandingPolicy,
  partnerBrandingPolicySchema,
} from "@workspace/db";
import {
  GetControlTowerPartnerBrandingPolicyParams,
  GetControlTowerPartnerBrandingPolicyResponse,
  GetControlTowerPartnerCatalogParams,
  GetControlTowerPartnerCatalogResponse,
  UpdateControlTowerPartnerBrandingPolicyBody,
  UpdateControlTowerPartnerBrandingPolicyParams,
  UpdateControlTowerPartnerBrandingPolicyResponse,
  UpdateControlTowerPartnerCatalogBody,
  UpdateControlTowerPartnerCatalogParams,
  UpdateControlTowerPartnerCatalogResponse,
  GetControlTowerBrandingPolicyResponse,
  UpdateControlTowerBrandingPolicyBody,
  UpdateControlTowerBrandingPolicyResponse,
} from "@workspace/api-zod";
import {
  controlTowerActorFromResponse,
  createControlTowerAuditEvent,
  getPartnerAncestorIds,
  requireControlTowerPermission,
} from "../../lib/control-tower";
import { selectionScopeKey } from "../../lib/partner-onboarding";

const router: IRouter = Router();

const defaultPolicy = partnerBrandingPolicySchema.parse({
  allowWhiteLabel: false,
  allowSubdomain: false,
  allowedSubdomainSuffixes: [],
  allowCustomDomainRequests: false,
  allowedPrimaryColors: [],
  allowedSecondaryColors: [],
});

function intersectRestrictions(
  parent: string[],
  child: string[],
): string[] {
  if (!parent.length) return [...child];
  if (!child.length) return [...parent];
  const parentValues = new Set(parent.map((value) => value.toLowerCase()));
  return child.filter((value) => parentValues.has(value.toLowerCase()));
}

function mergePolicy(parent: PartnerBrandingPolicy, child: PartnerBrandingPolicy) {
  return {
    allowWhiteLabel: parent.allowWhiteLabel && child.allowWhiteLabel,
    allowSubdomain: parent.allowSubdomain && child.allowSubdomain,
    allowedSubdomainSuffixes: intersectRestrictions(
      parent.allowedSubdomainSuffixes,
      child.allowedSubdomainSuffixes,
    ),
    allowCustomDomainRequests:
      parent.allowCustomDomainRequests && child.allowCustomDomainRequests,
    allowedPrimaryColors: intersectRestrictions(
      parent.allowedPrimaryColors,
      child.allowedPrimaryColors,
    ),
    allowedSecondaryColors: intersectRestrictions(
      parent.allowedSecondaryColors,
      child.allowedSecondaryColors,
    ),
  };
}

function policyIsSubset(
  parent: PartnerBrandingPolicy,
  child: PartnerBrandingPolicy,
): boolean {
  const listIsSubset = (allowed: string[], requested: string[]) =>
    !allowed.length ||
    requested.every((value) =>
      allowed.some((entry) => entry.toLowerCase() === value.toLowerCase()),
    );
  return (
    (!child.allowWhiteLabel || parent.allowWhiteLabel) &&
    (!child.allowSubdomain || parent.allowSubdomain) &&
    (!child.allowCustomDomainRequests || parent.allowCustomDomainRequests) &&
    listIsSubset(parent.allowedSubdomainSuffixes, child.allowedSubdomainSuffixes) &&
    listIsSubset(parent.allowedPrimaryColors, child.allowedPrimaryColors) &&
    listIsSubset(parent.allowedSecondaryColors, child.allowedSecondaryColors)
  );
}

async function loadEffectivePolicy(
  tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
  partnerId: string,
) {
  const ancestors = (await getPartnerAncestorIds(tx, partnerId)).reverse();
  const scopeKeys = [
    "global",
    ...ancestors.map((id) => `partner:${id}`),
    `partner:${partnerId}`,
  ];
  const rows = await tx
    .select({
      scopeKey: controlTowerBrandingPolicies.scopeKey,
      policy: controlTowerBrandingPolicies.policy,
    })
    .from(controlTowerBrandingPolicies)
    .where(inArray(controlTowerBrandingPolicies.scopeKey, scopeKeys));
  const byScope = new Map(rows.map((row) => [row.scopeKey, row.policy]));
  let effective = byScope.get("global") ?? defaultPolicy;
  for (const scopeKey of scopeKeys.slice(1)) {
    const policy = byScope.get(scopeKey);
    if (policy) effective = mergePolicy(effective, policy);
  }
  return effective;
}

router.get(
  "/control-tower/partners/:id/catalog",
  requireControlTowerPermission("partner_catalog:manage"),
  async (req, res): Promise<void> => {
    const params = GetControlTowerPartnerCatalogParams.safeParse(req.params);
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }
    const entries = await db.transaction(async (tx) => {
      const [partner] = await tx
        .select()
        .from(controlTowerPartners)
        .where(eq(controlTowerPartners.id, params.data.id))
        .limit(1);
      if (!partner) throw new Error("Partner not found.");
      const parentAllowed = partner.parentPartnerId
        ? await loadEffectiveCatalogScopeKeys(tx, partner.parentPartnerId)
        : null;
      const rows = await tx
        .select({
          id: controlTowerPartnerCatalogEntries.id,
          partnerId: controlTowerPartnerCatalogEntries.partnerId,
          productId: controlTowerPartnerCatalogEntries.productId,
          productKey: controlTowerProducts.key,
          productName: controlTowerProducts.name,
          productDescription: controlTowerProducts.description,
          productStatus: controlTowerProducts.status,
          moduleId: controlTowerPartnerCatalogEntries.moduleId,
          moduleKey: controlTowerModules.key,
          moduleName: controlTowerModules.name,
          moduleDescription: controlTowerModules.description,
          moduleStatus: controlTowerModules.status,
          moduleDependencies: controlTowerModules.dependencies,
          submoduleId: controlTowerPartnerCatalogEntries.submoduleId,
          submoduleKey: controlTowerSubmodules.key,
          submoduleName: controlTowerSubmodules.name,
          submoduleDescription: controlTowerSubmodules.description,
          submoduleStatus: controlTowerSubmodules.status,
          submoduleDependencies: controlTowerSubmodules.dependencies,
          scopeKey: controlTowerPartnerCatalogEntries.scopeKey,
          status: controlTowerPartnerCatalogEntries.status,
        })
        .from(controlTowerPartnerCatalogEntries)
        .innerJoin(
          controlTowerProducts,
          eq(controlTowerPartnerCatalogEntries.productId, controlTowerProducts.id),
        )
        .leftJoin(
          controlTowerModules,
          eq(controlTowerPartnerCatalogEntries.moduleId, controlTowerModules.id),
        )
        .leftJoin(
          controlTowerSubmodules,
          eq(controlTowerPartnerCatalogEntries.submoduleId, controlTowerSubmodules.id),
        )
        .where(eq(controlTowerPartnerCatalogEntries.partnerId, params.data.id));
      const ownActiveKeys = new Set(
        rows
          .filter((row) => row.status === "active")
          .map((row) => row.scopeKey),
      );
      const modules = await tx
        .select({ id: controlTowerModules.id, key: controlTowerModules.key })
        .from(controlTowerModules);
      const submodules = await tx
        .select({ id: controlTowerSubmodules.id, key: controlTowerSubmodules.key })
        .from(controlTowerSubmodules);
      const moduleIdsByKey = new Map(modules.map((module) => [module.key, module.id]));
      const submoduleIdsByKey = new Map(
        submodules.map((submodule) => [submodule.key, submodule.id]),
      );
      return rows.map((row) => {
        const dependencies = row.submoduleId
          ? row.submoduleDependencies ?? []
          : row.moduleDependencies ?? [];
        const dependencyScopes = dependencies.map((key) => {
          if (row.submoduleId && row.moduleId) {
            const submoduleId = submoduleIdsByKey.get(key);
            return submoduleId
              ? selectionScopeKey(row.productId, row.moduleId, submoduleId)
              : null;
          }
          const moduleId = moduleIdsByKey.get(key);
          return moduleId ? selectionScopeKey(row.productId, moduleId) : null;
        });
        const missingDependency = dependencyScopes.some(
          (scopeKey) =>
            !scopeKey ||
            !ownActiveKeys.has(scopeKey) ||
            (parentAllowed !== null && !parentAllowed.has(scopeKey)),
        );
        const unavailableReason =
          row.status !== "active"
            ? "This scope is inactive in the partner catalog."
            : row.productStatus !== "registered"
              ? "The product is not registered."
              : row.moduleId && row.moduleStatus !== "registered"
                ? "The module is not registered."
                : row.submoduleId && row.submoduleStatus !== "registered"
                  ? "The submodule is not registered."
                  : parentAllowed !== null && !parentAllowed.has(row.scopeKey)
                    ? "The parent partner has not authorized this scope."
                    : missingDependency
                      ? "One or more required dependencies are not authorized."
                      : null;
        return {
          id: row.id,
          productId: row.productId,
          productKey: row.productKey,
          productName: row.productName,
          productDescription: row.productDescription,
          moduleId: row.moduleId,
          moduleKey: row.moduleKey,
          moduleName: row.moduleName,
          moduleDescription: row.moduleDescription,
          submoduleId: row.submoduleId,
          submoduleKey: row.submoduleKey,
          submoduleName: row.submoduleName,
          submoduleDescription: row.submoduleDescription,
          dependencies,
          status: row.status,
          available: unavailableReason === null,
          unavailableReason,
        };
      });
    });
    res.json(
      GetControlTowerPartnerCatalogResponse.parse(entries),
    );
  },
);

router.put(
  "/control-tower/partners/:id/catalog",
  requireControlTowerPermission("partner_catalog:manage"),
  async (req, res): Promise<void> => {
    const params = UpdateControlTowerPartnerCatalogParams.safeParse(req.params);
    const parsed = UpdateControlTowerPartnerCatalogBody.safeParse(req.body);
    if (!params.success || !parsed.success) {
      res.status(400).json({ error: parsed.error?.message ?? params.error?.message ?? "Invalid request." });
      return;
    }
    const actor = controlTowerActorFromResponse(res);
    const { id: partnerId } = params.data;
    const scopeKeys = parsed.data.entries.map((entry) =>
      selectionScopeKey(
        entry.productId,
        entry.moduleId,
        entry.submoduleId,
      ),
    );
    if (new Set(scopeKeys).size !== scopeKeys.length) {
      res.status(400).json({ error: "The partner catalog contains duplicate scopes." });
      return;
    }
    const result = await db.transaction(async (tx) => {
      const [partner] = await tx
        .select()
        .from(controlTowerPartners)
        .where(eq(controlTowerPartners.id, partnerId))
        .for("update")
        .limit(1);
      if (!partner) throw new Error("Partner not found.");
      const parentAllowed = partner.parentPartnerId
        ? await loadEffectiveCatalogScopeKeys(tx, partner.parentPartnerId)
        : null;
      const productIds = [...new Set(parsed.data.entries.map((entry) => entry.productId))];
      const products = productIds.length
        ? await tx
            .select({ id: controlTowerProducts.id, status: controlTowerProducts.status })
            .from(controlTowerProducts)
            .where(inArray(controlTowerProducts.id, productIds))
        : [];
      const productById = new Map(products.map((product) => [product.id, product]));
      if (products.length !== productIds.length) {
        throw new Error("One or more selected products do not exist.");
      }
      for (const [index, entry] of parsed.data.entries.entries()) {
        if (entry.status === "active" && productById.get(entry.productId)?.status !== "registered") {
          throw new Error("Only registered products can be offered by a partner.");
        }
        if (entry.moduleId) {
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
                eq(controlTowerModules.id, entry.moduleId),
                eq(controlTowerProductModules.productId, entry.productId),
              ),
            )
            .limit(1);
          if (!module || (entry.status === "active" && module.status !== "registered")) {
            throw new Error("A selected module is unavailable for the product.");
          }
          if (entry.status === "active") {
            for (const dependencyKey of module.dependencies ?? []) {
              const [dependency] = await tx
                .select({ id: controlTowerModules.id })
                .from(controlTowerModules)
                .where(eq(controlTowerModules.key, dependencyKey))
                .limit(1);
              if (
                !dependency ||
                !parsed.data.entries.some(
                  (candidate) =>
                    candidate.productId === entry.productId &&
                    candidate.moduleId === dependency.id &&
                    candidate.status === "active",
                )
              ) {
                throw new Error(
                  `Module ${module.key} requires the partner to enable dependency ${dependencyKey}.`,
                );
              }
            }
          }
          if (entry.submoduleId) {
            const [submodule] = await tx
              .select({
                id: controlTowerSubmodules.id,
                status: controlTowerSubmodules.status,
                key: controlTowerSubmodules.key,
                dependencies: controlTowerSubmodules.dependencies,
              })
              .from(controlTowerSubmodules)
              .where(
                and(
                  eq(controlTowerSubmodules.id, entry.submoduleId),
                  eq(controlTowerSubmodules.moduleId, module.id),
                ),
              )
              .limit(1);
            if (!submodule || (entry.status === "active" && submodule.status !== "registered")) {
              throw new Error("A selected submodule is unavailable for its module.");
            }
            if (entry.status === "active") {
              for (const dependencyKey of submodule.dependencies ?? []) {
                const [dependency] = await tx
                  .select({ id: controlTowerSubmodules.id })
                  .from(controlTowerSubmodules)
                  .where(eq(controlTowerSubmodules.key, dependencyKey))
                  .limit(1);
                if (
                  !dependency ||
                  !parsed.data.entries.some(
                    (candidate) =>
                      candidate.productId === entry.productId &&
                      candidate.moduleId === entry.moduleId &&
                      candidate.submoduleId === dependency.id &&
                      candidate.status === "active",
                  )
                ) {
                  throw new Error(
                    `Submodule ${submodule.key} requires the partner to enable dependency ${dependencyKey}.`,
                  );
                }
              }
            }
          }
        } else if (entry.submoduleId) {
          throw new Error("A submodule must belong to a selected module.");
        }
        if (
          entry.status === "active" &&
          parentAllowed &&
          !parentAllowed.has(scopeKeys[index])
        ) {
          throw new Error("A child partner cannot offer a scope its parent does not allow.");
        }
      }
      const previousEntries = await tx
        .select({
          scopeKey: controlTowerPartnerCatalogEntries.scopeKey,
          status: controlTowerPartnerCatalogEntries.status,
        })
        .from(controlTowerPartnerCatalogEntries)
        .where(eq(controlTowerPartnerCatalogEntries.partnerId, partnerId));
      await tx
        .delete(controlTowerPartnerCatalogEntries)
        .where(eq(controlTowerPartnerCatalogEntries.partnerId, partnerId));
      if (parsed.data.entries.length) {
        await tx.insert(controlTowerPartnerCatalogEntries).values(
          parsed.data.entries.map((entry, index) => ({
            partnerId,
            productId: entry.productId,
            moduleId: entry.moduleId ?? null,
            submoduleId: entry.submoduleId ?? null,
            scopeKey: scopeKeys[index],
            status: entry.status,
            createdByUserId: actor.userId,
            createdByEmail: actor.email,
          })),
        );
      }
      await tx.insert(controlTowerAuditEvents).values(
        createControlTowerAuditEvent(
          actor,
          "partner.catalog_updated",
          "partner",
          partnerId,
          "Updated the partner's permitted product and module catalog.",
          {
            previousScopes: previousEntries.map((entry) => ({
              scopeKey: entry.scopeKey,
              status: entry.status,
            })),
            nextScopes: parsed.data.entries.map((entry, index) => ({
              scopeKey: scopeKeys[index],
              status: entry.status,
            })),
          },
        ),
      );
      return parsed.data.entries;
    }).catch((error) => {
      if (error instanceof Error && error.message !== "Partner not found.") {
        return { error: error.message };
      }
      throw error;
    });
    if ("error" in result) {
      res.status(result.error.includes("not allow") ? 403 : 400).json({ error: result.error });
      return;
    }
    const rows = await db
      .select({
        id: controlTowerPartnerCatalogEntries.id,
        productId: controlTowerPartnerCatalogEntries.productId,
        productKey: controlTowerProducts.key,
        productName: controlTowerProducts.name,
        productDescription: controlTowerProducts.description,
        moduleId: controlTowerPartnerCatalogEntries.moduleId,
        moduleKey: controlTowerModules.key,
        moduleName: controlTowerModules.name,
        moduleDescription: controlTowerModules.description,
        submoduleId: controlTowerPartnerCatalogEntries.submoduleId,
        submoduleKey: controlTowerSubmodules.key,
        submoduleName: controlTowerSubmodules.name,
        submoduleDescription: controlTowerSubmodules.description,
        moduleDependencies: controlTowerModules.dependencies,
        submoduleDependencies: controlTowerSubmodules.dependencies,
        productStatus: controlTowerProducts.status,
        moduleStatus: controlTowerModules.status,
        submoduleStatus: controlTowerSubmodules.status,
        status: controlTowerPartnerCatalogEntries.status,
      })
      .from(controlTowerPartnerCatalogEntries)
      .innerJoin(
        controlTowerProducts,
        eq(controlTowerPartnerCatalogEntries.productId, controlTowerProducts.id),
      )
      .leftJoin(
        controlTowerModules,
        eq(controlTowerPartnerCatalogEntries.moduleId, controlTowerModules.id),
      )
      .leftJoin(
        controlTowerSubmodules,
        eq(controlTowerPartnerCatalogEntries.submoduleId, controlTowerSubmodules.id),
      )
      .where(eq(controlTowerPartnerCatalogEntries.partnerId, partnerId));
    res.json(
      UpdateControlTowerPartnerCatalogResponse.parse(
        rows.map((row) => {
          const dependencies = row.submoduleId
            ? row.submoduleDependencies ?? []
            : row.moduleDependencies ?? [];
          const available =
            row.status === "active" &&
            row.productStatus === "registered" &&
            (!row.moduleId || row.moduleStatus === "registered") &&
            (!row.submoduleId || row.submoduleStatus === "registered");
          return {
            id: row.id,
            productId: row.productId,
            productKey: row.productKey,
            productName: row.productName,
            productDescription: row.productDescription,
            moduleId: row.moduleId,
            moduleKey: row.moduleKey,
            moduleName: row.moduleName,
            moduleDescription: row.moduleDescription,
            submoduleId: row.submoduleId,
            submoduleKey: row.submoduleKey,
            submoduleName: row.submoduleName,
            submoduleDescription: row.submoduleDescription,
            dependencies,
            status: row.status,
            available,
            unavailableReason: available
              ? null
              : row.status !== "active"
                ? "This scope is inactive in the partner catalog."
                : "A registry item is no longer available.",
          };
        }),
      ),
    );
  },
);

async function loadEffectiveCatalogScopeKeys(
  tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
  partnerId: string,
): Promise<Set<string>> {
  const ancestors = (await getPartnerAncestorIds(tx, partnerId)).reverse();
  const lineage = [...ancestors, partnerId];
  const scopes = await Promise.all(
    lineage.map(async (id) => {
      const rows = await tx
        .select({ scopeKey: controlTowerPartnerCatalogEntries.scopeKey })
        .from(controlTowerPartnerCatalogEntries)
        .where(
          and(
            eq(controlTowerPartnerCatalogEntries.partnerId, id),
            eq(controlTowerPartnerCatalogEntries.status, "active"),
          ),
        );
      return new Set(rows.map((row) => row.scopeKey));
    }),
  );
  if (!scopes.length) return new Set();
  const effective = new Set(scopes[0]);
  for (const scope of scopes.slice(1)) {
    for (const key of effective) {
      if (!scope.has(key)) effective.delete(key);
    }
  }
  return effective;
}

router.get(
  "/control-tower/partners/:id/branding-policy",
  requireControlTowerPermission("branding:manage"),
  async (req, res): Promise<void> => {
    const params = GetControlTowerPartnerBrandingPolicyParams.safeParse(req.params);
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }
    const policy = await db.transaction((tx) =>
      loadEffectivePolicy(tx, params.data.id),
    );
    res.json(GetControlTowerPartnerBrandingPolicyResponse.parse(policy));
  },
);

router.put(
  "/control-tower/partners/:id/branding-policy",
  requireControlTowerPermission("branding:manage"),
  async (req, res): Promise<void> => {
    const params = UpdateControlTowerPartnerBrandingPolicyParams.safeParse(req.params);
    const parsed = UpdateControlTowerPartnerBrandingPolicyBody.safeParse(req.body);
    if (!params.success || !parsed.success) {
      res.status(400).json({ error: parsed.error?.message ?? params.error?.message ?? "Invalid request." });
      return;
    }
    const actor = controlTowerActorFromResponse(res);
    const result = await db.transaction(async (tx) => {
      const [partner] = await tx
        .select()
        .from(controlTowerPartners)
        .where(eq(controlTowerPartners.id, params.data.id))
        .limit(1);
      if (!partner) throw new Error("Partner not found.");
      const parent = partner.parentPartnerId
        ? await loadEffectivePolicy(tx, partner.parentPartnerId)
        : (await tx
            .select({ policy: controlTowerBrandingPolicies.policy })
            .from(controlTowerBrandingPolicies)
            .where(eq(controlTowerBrandingPolicies.scopeKey, "global"))
            .limit(1))[0]?.policy ?? defaultPolicy;
      if (!policyIsSubset(parent, parsed.data)) {
        throw new Error("A child branding policy cannot broaden its parent policy.");
      }
      const scopeKey = `partner:${partner.id}`;
      await tx
        .insert(controlTowerBrandingPolicies)
        .values({
          scopeKey,
          partnerId: partner.id,
          policy: parsed.data,
          updatedByUserId: actor.userId,
          updatedByEmail: actor.email,
        })
        .onConflictDoUpdate({
          target: controlTowerBrandingPolicies.scopeKey,
          set: {
            policy: parsed.data,
            updatedByUserId: actor.userId,
            updatedByEmail: actor.email,
            updatedAt: new Date(),
          },
        });
      await tx.insert(controlTowerAuditEvents).values(
        createControlTowerAuditEvent(
          actor,
          "partner.branding_policy_updated",
          "partner",
          partner.id,
          "Updated a partner branding policy.",
          { policy: parsed.data },
        ),
      );
      return loadEffectivePolicy(tx, partner.id);
    }).catch((error) => ({ error: error instanceof Error ? error.message : "Policy update failed." }));
    if ("error" in result) {
      res.status(result.error.includes("broaden") ? 403 : 400).json({ error: result.error });
      return;
    }
    res.json(UpdateControlTowerPartnerBrandingPolicyResponse.parse(result));
  },
);

router.get(
  "/control-tower/branding-policy",
  requireControlTowerPermission("branding:manage"),
  async (_req, res): Promise<void> => {
    const [row] = await db
      .select({ policy: controlTowerBrandingPolicies.policy })
      .from(controlTowerBrandingPolicies)
      .where(eq(controlTowerBrandingPolicies.scopeKey, "global"))
      .limit(1);
    res.json(GetControlTowerBrandingPolicyResponse.parse(row?.policy ?? defaultPolicy));
  },
);

router.put(
  "/control-tower/branding-policy",
  requireControlTowerPermission("branding:manage"),
  async (req, res): Promise<void> => {
    const parsed = UpdateControlTowerBrandingPolicyBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }
    const actor = controlTowerActorFromResponse(res);
    if (actor.roleKey !== "super_admin") {
      res.status(403).json({ error: "Only the Super Admin can change root branding policy." });
      return;
    }
    const globalPolicy = partnerBrandingPolicySchema.parse(parsed.data);
    const policy = await db.transaction(async (tx) => {
      await tx
        .insert(controlTowerBrandingPolicies)
        .values({
          scopeKey: "global",
          partnerId: null,
          policy: globalPolicy,
          updatedByUserId: actor.userId,
          updatedByEmail: actor.email,
        })
        .onConflictDoUpdate({
          target: controlTowerBrandingPolicies.scopeKey,
          set: {
            policy: globalPolicy,
            updatedByUserId: actor.userId,
            updatedByEmail: actor.email,
            updatedAt: new Date(),
          },
        });
      await tx.insert(controlTowerAuditEvents).values(
        createControlTowerAuditEvent(
          actor,
          "branding.root_policy_updated",
          "branding_policy",
          "global",
          "Updated root branding constraints.",
          { policy: globalPolicy },
        ),
      );
      return globalPolicy;
    });
    res.json(UpdateControlTowerBrandingPolicyResponse.parse(policy));
  },
);

export default router;
