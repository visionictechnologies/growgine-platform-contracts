import { and, asc, count, desc, eq, ilike, inArray, ne, or } from "drizzle-orm";
import { Router, type IRouter } from "express";
import {
  controlTowerAuditEvents,
  controlTowerBrandingPolicies,
  controlTowerCustomerAccessControls,
  controlTowerCustomerOnboardingTasks,
  controlTowerCustomerProfiles,
  controlTowerCustomerSelections,
  controlTowerCustomers,
  controlTowerEntitlementGrants,
  controlTowerModules,
  controlTowerPartnerCatalogEntries,
  controlTowerPartners,
  controlTowerPlanVersions,
  controlTowerProductModules,
  controlTowerProducts,
  controlTowerProvisioningEvents,
  controlTowerProvisioningOperations,
  controlTowerSubmodules,
  db,
  partnerBrandingPolicySchema,
  type PartnerBrandingPolicy,
} from "@workspace/db";
import {
  GetControlTowerProvisioningParams,
  GetControlTowerProvisioningResponse,
  GetPartnerPortalProvisioningParams,
  GetPartnerPortalProvisioningResponse,
  GetPartnerPortalSummaryResponse,
  ListControlTowerProvisioningQueryParams,
  ListControlTowerProvisioningResponse,
  ListPartnerPortalCatalogResponse,
  ListPartnerPortalCustomersQueryParams,
  ListPartnerPortalCustomersResponse,
  ListPartnerPortalProvisioningResponse,
  SubmitPartnerProvisioningBody,
  SubmitPartnerProvisioningResponse,
  TransitionControlTowerProvisioningBody,
  TransitionControlTowerProvisioningParams,
  TransitionControlTowerProvisioningResponse,
  TransitionPartnerPortalProvisioningBody,
  TransitionPartnerPortalProvisioningParams,
  TransitionPartnerPortalProvisioningResponse,
  UpdateControlTowerOnboardingTaskBody,
  UpdateControlTowerOnboardingTaskParams,
  UpdateControlTowerOnboardingTaskResponse,
  UpdatePartnerPortalCustomerBody,
  UpdatePartnerPortalCustomerParams,
  UpdatePartnerPortalCustomerResponse,
  UpdatePartnerOnboardingTaskBody,
  UpdatePartnerOnboardingTaskParams,
  UpdatePartnerOnboardingTaskResponse,
} from "@workspace/api-zod";
import {
  controlTowerActorFromResponse,
  createControlTowerAuditEvent,
  getPartnerAncestorIds,
  getPartnerScopeIds,
  requireControlTowerPermission,
} from "../../lib/control-tower";
import { assertPartnerCustomerCapacity } from "../../lib/customer-capacity";
import {
  canAdminTransition,
  canPartnerTransition,
  intersectPartnerCatalogScopes,
  isOperationallyActive,
  nextStatusForSelection,
  onboardingProgress,
  selectionScopeKey,
  type ProvisioningAction,
} from "../../lib/partner-onboarding";
import { getGrantEffectiveStatus } from "../../lib/entitlements";

const router: IRouter = Router();

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];
type ProvisioningInput = ReturnType<typeof SubmitPartnerProvisioningBody.parse>;
type SelectionInput = {
  selections: Array<{
    productId: string;
    moduleId?: string | null;
    submoduleId?: string | null;
  }>;
};

class RequestError extends Error {
  constructor(
    message: string,
    readonly statusCode: number,
  ) {
    super(message);
  }
}

function jsonKey(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(jsonKey).join(",")}]`;
  if (value && typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>).sort(([a], [b]) =>
      a.localeCompare(b),
    );
    return `{${entries.map(([key, item]) => `${JSON.stringify(key)}:${jsonKey(item)}`).join(",")}}`;
  }
  return JSON.stringify(value);
}

function serializeOperation(
  operation: typeof controlTowerProvisioningOperations.$inferSelect,
  customerName: string | null,
  suspensionAuthority?: string | null,
) {
  return {
    id: operation.id,
    idempotencyKey: operation.idempotencyKey,
    partnerId: operation.partnerId,
    customerId: operation.customerId,
    customerName,
    status: operation.status,
    attemptCount: operation.attemptCount,
    transitionVersion: operation.transitionVersion,
    lastError: operation.lastError,
    ...(suspensionAuthority !== undefined ? { suspensionAuthority } : {}),
    createdAt: operation.createdAt.toISOString(),
    updatedAt: operation.updatedAt.toISOString(),
  };
}

async function loadEffectiveCatalogScopeKeys(
  tx: Transaction,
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
      return rows.map((row) => row.scopeKey);
    }),
  );
  return intersectPartnerCatalogScopes(scopes);
}

async function loadEffectiveCatalog(
  tx: Transaction,
  partnerId: string,
) {
  const ancestors = (await getPartnerAncestorIds(tx, partnerId)).reverse();
  const lineage = [...ancestors, partnerId];
  const allowed = await loadEffectiveCatalogScopeKeys(tx, partnerId);
  if (!allowed.size) return [];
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
    .where(
      and(
        inArray(controlTowerPartnerCatalogEntries.partnerId, lineage),
        eq(controlTowerPartnerCatalogEntries.status, "active"),
      ),
    );
  const rowByScope = new Map<string, (typeof rows)[number]>();
  for (const row of rows) {
    if (row.partnerId === partnerId && allowed.has(row.scopeKey)) {
      rowByScope.set(row.scopeKey, row);
    }
  }
  const effectiveScopeKeys = new Set(rowByScope.keys());
  const moduleIdByKey = new Map(
    rows.flatMap((row) =>
      row.moduleKey && row.moduleId ? [[row.moduleKey, row.moduleId] as const] : [],
    ),
  );
  const submoduleIdByKey = new Map(
    rows.flatMap((row) =>
      row.submoduleKey && row.submoduleId
        ? [[row.submoduleKey, row.submoduleId] as const]
        : [],
    ),
  );
  return [...rowByScope.values()].filter((row) => {
    if (
      row.productStatus !== "registered" ||
      (row.moduleId && row.moduleStatus !== "registered") ||
      (row.submoduleId && row.submoduleStatus !== "registered")
    ) {
      return false;
    }
    const missingModuleDependency = (row.moduleDependencies ?? []).some((key) => {
      const moduleId = moduleIdByKey.get(key);
      return !moduleId || !effectiveScopeKeys.has(selectionScopeKey(row.productId, moduleId));
    });
    const missingSubmoduleDependency = (row.submoduleDependencies ?? []).some((key) => {
      const submoduleId = submoduleIdByKey.get(key);
      return (
        !submoduleId ||
        !row.moduleId ||
        !effectiveScopeKeys.has(
          selectionScopeKey(row.productId, row.moduleId, submoduleId),
        )
      );
    });
    return !missingModuleDependency && !missingSubmoduleDependency;
  });
}

async function loadEffectiveBrandingPolicy(
  tx: Transaction,
  partnerId: string,
): Promise<PartnerBrandingPolicy> {
  const ancestors = (await getPartnerAncestorIds(tx, partnerId)).reverse();
  const keys = ["global", ...ancestors.map((id) => `partner:${id}`), `partner:${partnerId}`];
  const rows = await tx
    .select({
      scopeKey: controlTowerBrandingPolicies.scopeKey,
      policy: controlTowerBrandingPolicies.policy,
    })
    .from(controlTowerBrandingPolicies)
    .where(inArray(controlTowerBrandingPolicies.scopeKey, keys));
  const byKey = new Map(rows.map((row) => [row.scopeKey, row.policy]));
  const defaultPolicy = partnerBrandingPolicySchema.parse({
    allowWhiteLabel: false,
    allowSubdomain: false,
    allowedSubdomainSuffixes: [],
    allowCustomDomainRequests: false,
    allowedPrimaryColors: [],
    allowedSecondaryColors: [],
  });
  let effective = byKey.get("global") ?? defaultPolicy;
  for (const key of keys.slice(1)) {
    const policy = byKey.get(key);
    if (!policy) continue;
    const child = partnerBrandingPolicySchema.parse(policy);
    effective = {
      allowWhiteLabel: effective.allowWhiteLabel && child.allowWhiteLabel,
      allowSubdomain: effective.allowSubdomain && child.allowSubdomain,
      allowCustomDomainRequests:
        effective.allowCustomDomainRequests && child.allowCustomDomainRequests,
      allowedSubdomainSuffixes: intersectRestrictions(
        effective.allowedSubdomainSuffixes,
        child.allowedSubdomainSuffixes,
      ),
      allowedPrimaryColors: intersectRestrictions(
        effective.allowedPrimaryColors,
        child.allowedPrimaryColors,
      ),
      allowedSecondaryColors: intersectRestrictions(
        effective.allowedSecondaryColors,
        child.allowedSecondaryColors,
      ),
    };
  }
  return effective;
}

function intersectRestrictions(parent: string[], child: string[]): string[] {
  if (!parent.length) return child;
  if (!child.length) return parent;
  const allowed = new Set(parent.map((value) => value.toLowerCase()));
  return child.filter((value) => allowed.has(value.toLowerCase()));
}

function assertWithinPolicy(
  input: Pick<
    ProvisioningInput,
    | "whiteLabelEnabled"
    | "preferredSubdomain"
    | "customDomainRequest"
    | "primaryColor"
    | "secondaryColor"
  >,
  policy: PartnerBrandingPolicy,
) {
  if (input.whiteLabelEnabled && !policy.allowWhiteLabel) {
    throw new RequestError("White-label branding is not permitted by the partner policy.", 403);
  }
  if (input.preferredSubdomain) {
    if (!policy.allowSubdomain) {
      throw new RequestError("Subdomain requests are not permitted by the partner policy.", 403);
    }
    const value = input.preferredSubdomain.toLowerCase();
    const validSuffix =
      !policy.allowedSubdomainSuffixes.length ||
      policy.allowedSubdomainSuffixes.some((suffix) =>
        value.endsWith(`.${suffix.toLowerCase().replace(/^\./, "")}`),
      );
    if (!validSuffix || !/^[a-z0-9.-]+$/.test(value)) {
      throw new RequestError("The requested subdomain is outside the allowed suffix policy.", 400);
    }
  }
  if (input.customDomainRequest && !policy.allowCustomDomainRequests) {
    throw new RequestError("Custom domain requests are not permitted by the partner policy.", 403);
  }
  if (
    input.customDomainRequest &&
    !/^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i.test(
      input.customDomainRequest,
    )
  ) {
    throw new RequestError("Enter a valid domain name without a scheme or path.", 400);
  }
  if (
    input.primaryColor &&
    policy.allowedPrimaryColors.length &&
    !policy.allowedPrimaryColors.some(
      (color) => color.toLowerCase() === input.primaryColor?.toLowerCase(),
    )
  ) {
    throw new RequestError("The primary brand color is not permitted by policy.", 400);
  }
  if (
    input.secondaryColor &&
    policy.allowedSecondaryColors.length &&
    !policy.allowedSecondaryColors.some(
      (color) => color.toLowerCase() === input.secondaryColor?.toLowerCase(),
    )
  ) {
    throw new RequestError("The secondary brand color is not permitted by policy.", 400);
  }
}

function assertBrandingReferencesArePaths(...references: Array<string | null | undefined>) {
  if (references.some((reference) => reference && /^data:/i.test(reference))) {
    throw new RequestError(
      "Branding references may point to a stored asset or URL; inline file data is not accepted.",
      400,
    );
  }
}

async function validateSelections(
  tx: Transaction,
  partnerId: string,
  input: SelectionInput,
) {
  const catalog = await loadEffectiveCatalog(tx, partnerId);
  const available = new Set(catalog.map((entry) => entry.scopeKey));
  const requestedKeys = input.selections.map((selection) =>
    selectionScopeKey(
      selection.productId,
      selection.moduleId,
      selection.submoduleId,
    ),
  );
  if (new Set(requestedKeys).size !== requestedKeys.length) {
    throw new RequestError("The same product or module was selected more than once.", 400);
  }
  const moduleSelections = input.selections.filter((selection) => selection.moduleId);
  if (
    input.selections.some(
      (selection) => selection.submoduleId && !selection.moduleId,
    )
  ) {
    throw new RequestError("A submodule must be selected with its parent module.", 400);
  }
  if (moduleSelections.length) {
    const productIds = [...new Set(moduleSelections.map((selection) => selection.productId))];
    const moduleIds = [...new Set(moduleSelections.map((selection) => selection.moduleId!))];
    const associations = await tx
      .select({
        productId: controlTowerProductModules.productId,
        moduleId: controlTowerProductModules.moduleId,
      })
      .from(controlTowerProductModules)
      .where(
        and(
          inArray(controlTowerProductModules.productId, productIds),
          inArray(controlTowerProductModules.moduleId, moduleIds),
        ),
      );
    const associationKeys = new Set(
      associations.map((association) => `${association.productId}:${association.moduleId}`),
    );
    if (
      moduleSelections.some(
        (selection) =>
          !associationKeys.has(`${selection.productId}:${selection.moduleId}`),
      )
    ) {
      throw new RequestError("A selected module is no longer linked to its product.", 403);
    }
  }
  for (const key of requestedKeys) {
    if (!available.has(key)) {
      throw new RequestError("A selected product or module is not permitted for this partner.", 403);
    }
  }
  const modules = input.selections.flatMap((selection) =>
    selection.moduleId ? [selection.moduleId] : [],
  );
  const submodules = input.selections.flatMap((selection) =>
    selection.submoduleId ? [selection.submoduleId] : [],
  );
  const selectedModules = modules.length
    ? await tx
        .select({
          id: controlTowerModules.id,
          key: controlTowerModules.key,
          dependencies: controlTowerModules.dependencies,
        })
        .from(controlTowerModules)
        .where(inArray(controlTowerModules.id, modules))
    : [];
  const moduleByKey = new Map(
    (
      await tx
        .select({
          id: controlTowerModules.id,
          key: controlTowerModules.key,
        })
        .from(controlTowerModules)
    ).map((module) => [module.key, module.id]),
  );
  const selectedModuleIds = new Set(modules);
  for (const module of selectedModules) {
    for (const dependency of module.dependencies ?? []) {
      const dependencyId = moduleByKey.get(dependency);
      if (!dependencyId || !selectedModuleIds.has(dependencyId)) {
        throw new RequestError(
          `Module ${module.key} requires module ${dependency} in the onboarding selection.`,
          400,
        );
      }
    }
  }
  const selectedSubmodules = submodules.length
    ? await tx
        .select({
          id: controlTowerSubmodules.id,
          key: controlTowerSubmodules.key,
          dependencies: controlTowerSubmodules.dependencies,
        })
        .from(controlTowerSubmodules)
        .where(inArray(controlTowerSubmodules.id, submodules))
    : [];
  const submoduleByKey = new Map(
    (
      await tx
        .select({
          id: controlTowerSubmodules.id,
          key: controlTowerSubmodules.key,
        })
        .from(controlTowerSubmodules)
    ).map((submodule) => [submodule.key, submodule.id]),
  );
  const selectedSubmoduleIds = new Set(submodules);
  for (const submodule of selectedSubmodules) {
    for (const dependency of submodule.dependencies ?? []) {
      const dependencyId = submoduleByKey.get(dependency);
      if (!dependencyId || !selectedSubmoduleIds.has(dependencyId)) {
        throw new RequestError(
          `Submodule ${submodule.key} requires submodule ${dependency}.`,
          400,
        );
      }
    }
  }
}

async function assertNoPossibleDuplicate(
  tx: Transaction,
  partnerIds: string[],
  input: Pick<ProvisioningInput, "organizationName" | "contactEmail">,
  excludeCustomerId?: string,
) {
  const email = input.contactEmail.trim().toLowerCase();
  const organizationName = input.organizationName.trim();
  const conditions = [
    inArray(controlTowerCustomers.partnerId, partnerIds),
    or(
      ilike(controlTowerCustomers.contactEmail, email),
      ilike(controlTowerCustomers.organizationName, organizationName),
    )!,
  ];
  if (excludeCustomerId) {
    conditions.push(ne(controlTowerCustomers.id, excludeCustomerId));
  }
  const [possible] = await tx
    .select({
      id: controlTowerCustomers.id,
      organizationName: controlTowerCustomers.organizationName,
    })
    .from(controlTowerCustomers)
    .where(and(...conditions))
    .limit(1);
  if (possible) {
    throw new RequestError(
      "A customer with a matching business name or email already exists in this partner network. Review it before creating another record.",
      409,
    );
  }
}

function onboardingTasks(input: ProvisioningInput, customerId: string, actor: ReturnType<typeof controlTowerActorFromResponse>) {
  const hasSelections = input.selections.length > 0;
  const tasks = [
    { taskKey: "customer_details", label: "Customer details recorded", status: "completed", required: true },
    {
      taskKey: "product_selection",
      label: "Product and module selection recorded",
      status: hasSelections ? "completed" : "pending",
      required: true,
    },
    {
      taskKey: "branding_configuration",
      label: "Branding configuration reviewed",
      status: input.brandName || input.customerLogoReference ? "completed" : "pending",
      required: true,
    },
    {
      taskKey: "customer_admin_details",
      label: "Customer administrator details recorded",
      status: input.administratorEmail ? "completed" : "pending",
      required: true,
    },
    {
      taskKey: "domain_request_recorded",
      label: "Domain request recorded",
      status: input.preferredSubdomain || input.customDomainRequest ? "completed" : "skipped",
      required: !!(input.preferredSubdomain || input.customDomainRequest),
    },
    {
      taskKey: "entitlement_approval",
      label: "Entitlement approved in the Control Tower",
      status: hasSelections ? "pending" : "skipped",
      required: hasSelections,
    },
    {
      taskKey: "product_integration",
      label: "Product integration confirmed",
      status: hasSelections ? "pending" : "skipped",
      required: hasSelections,
    },
    { taskKey: "final_activation", label: "Operational activation confirmed", status: "pending", required: true },
  ];
  return tasks.map((task) => ({
    customerId,
    ...task,
    details: {},
    completedByUserId: task.status === "completed" ? actor.userId : null,
    completedByEmail: task.status === "completed" ? actor.email : null,
    completedAt: task.status === "completed" ? new Date() : null,
  }));
}

async function createCustomerFromOperation(
  tx: Transaction,
  partnerId: string,
  input: ProvisioningInput,
  actor: ReturnType<typeof controlTowerActorFromResponse>,
  operationId: string,
): Promise<{ customerId: string; status: string }> {
  const policy = await loadEffectiveBrandingPolicy(tx, partnerId);
  assertWithinPolicy(input, policy);
  assertBrandingReferencesArePaths(
    input.customerLogoReference,
    input.faviconReference,
  );
  await validateSelections(tx, partnerId, input);
  const partnerIds = await getPartnerScopeIds(tx, partnerId);
  await assertNoPossibleDuplicate(tx, partnerIds, input);
  await assertPartnerCustomerCapacity(tx, partnerId);
  const [customer] = await tx
    .insert(controlTowerCustomers)
    .values({
      organizationName: input.organizationName.trim(),
      contactName: input.contactName.trim(),
      contactEmail: input.contactEmail.trim().toLowerCase(),
      customerType: input.customerType,
      partnerId,
      notes: input.onboardingNotes ?? null,
      status: "inactive",
    })
    .returning();
  const [profile] = await tx
    .insert(controlTowerCustomerProfiles)
    .values({
      customerId: customer.id,
      legalName: input.legalName ?? null,
      industry: input.industry ?? null,
      contactPhone: input.contactPhone ?? null,
      country: input.country,
      state: input.state ?? null,
      city: input.city,
      businessAddress: input.businessAddress ?? null,
      expectedUserCount: input.expectedUserCount ?? null,
      expectedBranchCount: input.expectedBranchCount ?? null,
      administratorName: input.administratorName ?? null,
      administratorEmail: input.administratorEmail?.toLowerCase() ?? null,
      onboardingNotes: input.onboardingNotes ?? null,
      customerLogoReference: input.customerLogoReference ?? null,
      brandName: input.brandName ?? null,
      primaryColor: input.primaryColor ?? null,
      secondaryColor: input.secondaryColor ?? null,
      faviconReference: input.faviconReference ?? null,
      preferredSubdomain: input.preferredSubdomain ?? null,
      customDomainRequest: input.customDomainRequest ?? null,
      customDomainStatus: input.customDomainRequest ? "requested" : "none",
      whiteLabelEnabled: input.whiteLabelEnabled,
    })
    .returning();
  void profile;
  if (input.selections.length) {
    await tx.insert(controlTowerCustomerSelections).values(
      input.selections.map((selection) => ({
        customerId: customer.id,
        productId: selection.productId,
        moduleId: selection.moduleId ?? null,
        submoduleId: selection.submoduleId ?? null,
        selectionKey: selectionScopeKey(
          selection.productId,
          selection.moduleId,
          selection.submoduleId,
        ),
        status: "pending_entitlement",
        createdByUserId: actor.userId,
        createdByEmail: actor.email,
      })),
    );
  }
  await tx.insert(controlTowerCustomerOnboardingTasks).values(
    onboardingTasks(input, customer.id, actor),
  );
  await tx.insert(controlTowerCustomerAccessControls).values({
    customerId: customer.id,
    authority: "super_admin",
    reason: "Customer account created through partner onboarding.",
    changedByUserId: actor.userId,
    changedByEmail: actor.email,
  });
  await tx.insert(controlTowerAuditEvents).values(
    createControlTowerAuditEvent(
      actor,
      "customer.onboarding_submitted",
      "customer",
      customer.id,
      `Submitted onboarding for ${customer.organizationName}.`,
      { operationId, partnerId, selections: input.selections.length },
    ),
  );
  return {
    customerId: customer.id,
    status: nextStatusForSelection(input.selections.length),
  };
}

async function loadOperationDetail(tx: Transaction, operationId: string) {
  const [row] = await tx
    .select({
      operation: controlTowerProvisioningOperations,
      customerName: controlTowerCustomers.organizationName,
    })
    .from(controlTowerProvisioningOperations)
    .leftJoin(
      controlTowerCustomers,
      eq(controlTowerProvisioningOperations.customerId, controlTowerCustomers.id),
    )
    .where(eq(controlTowerProvisioningOperations.id, operationId))
    .limit(1);
  if (!row) return null;
  const customer = row.operation.customerId
    ? (
        await tx
          .select()
          .from(controlTowerCustomers)
          .where(eq(controlTowerCustomers.id, row.operation.customerId))
          .limit(1)
      )[0] ?? null
    : null;
  const accessControl = row.operation.customerId
    ? (
        await tx
          .select({
            authority: controlTowerCustomerAccessControls.authority,
          })
          .from(controlTowerCustomerAccessControls)
          .where(
            eq(
              controlTowerCustomerAccessControls.customerId,
              row.operation.customerId,
            ),
          )
          .limit(1)
      )[0] ?? null
    : null;
  const operation = serializeOperation(
    row.operation,
    row.customerName,
    accessControl?.authority ?? null,
  );
  const profile = row.operation.customerId
    ? (
        await tx
          .select()
          .from(controlTowerCustomerProfiles)
          .where(eq(controlTowerCustomerProfiles.customerId, row.operation.customerId))
          .limit(1)
      )[0] ?? null
    : null;
  const selectionRows = row.operation.customerId
    ? await tx
        .select({
          id: controlTowerCustomerSelections.id,
          productId: controlTowerCustomerSelections.productId,
          productName: controlTowerProducts.name,
          moduleId: controlTowerCustomerSelections.moduleId,
          moduleName: controlTowerModules.name,
          submoduleId: controlTowerCustomerSelections.submoduleId,
          submoduleName: controlTowerSubmodules.name,
          status: controlTowerCustomerSelections.status,
          isCurrent: controlTowerCustomerSelections.isCurrent,
          createdAt: controlTowerCustomerSelections.createdAt,
        })
        .from(controlTowerCustomerSelections)
        .innerJoin(
          controlTowerProducts,
          eq(controlTowerCustomerSelections.productId, controlTowerProducts.id),
        )
        .leftJoin(
          controlTowerModules,
          eq(controlTowerCustomerSelections.moduleId, controlTowerModules.id),
        )
        .leftJoin(
          controlTowerSubmodules,
          eq(controlTowerCustomerSelections.submoduleId, controlTowerSubmodules.id),
        )
        .where(eq(controlTowerCustomerSelections.customerId, row.operation.customerId))
    : [];
  const eventRows = await tx
    .select()
    .from(controlTowerProvisioningEvents)
    .where(eq(controlTowerProvisioningEvents.operationId, operationId))
    .orderBy(asc(controlTowerProvisioningEvents.createdAt));
  const taskRows = row.operation.customerId
    ? await tx
        .select()
        .from(controlTowerCustomerOnboardingTasks)
        .where(eq(controlTowerCustomerOnboardingTasks.customerId, row.operation.customerId))
        .orderBy(asc(controlTowerCustomerOnboardingTasks.createdAt))
    : [];
  const tasks = taskRows.map((task) => ({
    id: task.id,
    customerId: task.customerId,
    taskKey: task.taskKey,
    label: task.label,
    status: task.status,
    required: task.required,
    completedByEmail: task.completedByEmail,
    completedAt: task.completedAt?.toISOString() ?? null,
  }));
  const progressPercent = onboardingProgress(tasks);
  const operationallyActive = isOperationallyActive(
    customer?.status ?? "inactive",
    selectionRows.filter((selection) => selection.isCurrent).map((selection) => selection.status),
    tasks,
  );
  return {
    operation,
    customer: customer
      ? {
          ...customer,
          createdAt: customer.createdAt.toISOString(),
          updatedAt: customer.updatedAt.toISOString(),
        }
      : null,
    profile: profile
      ? {
          legalName: profile.legalName,
          industry: profile.industry,
          contactPhone: profile.contactPhone,
          country: profile.country,
          state: profile.state,
          city: profile.city,
          businessAddress: profile.businessAddress,
          expectedUserCount: profile.expectedUserCount,
          expectedBranchCount: profile.expectedBranchCount,
          administratorName: profile.administratorName,
          administratorEmail: profile.administratorEmail,
          onboardingNotes: profile.onboardingNotes,
          customerLogoReference: profile.customerLogoReference,
          brandName: profile.brandName,
          primaryColor: profile.primaryColor,
          secondaryColor: profile.secondaryColor,
          faviconReference: profile.faviconReference,
          preferredSubdomain: profile.preferredSubdomain,
          customDomainRequest: profile.customDomainRequest,
          customDomainStatus: profile.customDomainStatus,
          whiteLabelEnabled: profile.whiteLabelEnabled,
        }
      : null,
    selections: selectionRows,
    events: eventRows.map((event) => ({
      id: event.id,
      action: event.action,
      fromStatus: event.fromStatus,
      toStatus: event.toStatus,
      reason: event.reason,
      actorEmail: event.actorEmail,
      actorRoleKey: event.actorRoleKey,
      createdAt: event.createdAt.toISOString(),
    })),
    tasks,
    progressPercent,
    operationallyActive,
  };
}

async function addProvisioningEvent(
  tx: Transaction,
  operationId: string,
  actor: ReturnType<typeof controlTowerActorFromResponse>,
  partnerId: string | null,
  action: string,
  fromStatus: string | null,
  toStatus: string,
  reason: string,
  metadata: Record<string, unknown> = {},
) {
  await tx.insert(controlTowerProvisioningEvents).values({
    operationId,
    action,
    fromStatus,
    toStatus,
    reason,
    actorUserId: actor.userId,
    actorEmail: actor.email,
    actorRoleKey: actor.roleKey,
    partnerId,
    metadata,
  });
}

function assertPartnerScope(actorPartnerId: string | null, operationPartnerId: string | null) {
  if (actorPartnerId && actorPartnerId !== operationPartnerId) {
    throw new RequestError("The provisioning operation is outside your partner scope.", 404);
  }
}

async function loadOperationForActor(
  tx: Transaction,
  actorPartnerId: string | null,
  operationId: string,
) {
  const [operation] = await tx
    .select()
    .from(controlTowerProvisioningOperations)
    .where(eq(controlTowerProvisioningOperations.id, operationId))
    .for("update")
    .limit(1);
  if (!operation) throw new RequestError("Provisioning operation not found.", 404);
  if (actorPartnerId) {
    const scope = await getPartnerScopeIds(tx, actorPartnerId);
    if (!operation.partnerId || !scope.includes(operation.partnerId)) {
      throw new RequestError("Provisioning operation not found.", 404);
    }
  }
  return operation;
}

async function handleRetry(
  operationId: string,
  body: ReturnType<typeof TransitionPartnerPortalProvisioningBody.parse>,
  actor: ReturnType<typeof controlTowerActorFromResponse>,
  isAdmin: boolean,
) {
  const attempt = await db.transaction(async (tx) => {
    const operation = await loadOperationForActor(tx, actor.partnerId, operationId);
    if (operation.transitionVersion !== body.expectedVersion) {
      throw new RequestError("The operation changed; reload its latest state before acting.", 409);
    }
    const accessControl = operation.customerId
      ? (
          await tx
            .select()
            .from(controlTowerCustomerAccessControls)
            .where(eq(controlTowerCustomerAccessControls.customerId, operation.customerId))
            .limit(1)
        )[0] ?? null
      : null;
    const allowed = isAdmin
      ? canAdminTransition(operation.status, "retry")
      : canPartnerTransition(operation.status, "retry", accessControl?.authority ?? null);
    if (!allowed) {
      throw new RequestError("Only a failed onboarding operation can be retried.", 409);
    }
    if (!operation.partnerId || operation.customerId) {
      throw new RequestError(
        "This operation already has a customer record or no partner scope, so it cannot be safely retried.",
        409,
      );
    }
    const attemptCount = operation.attemptCount + 1;
    const transitionVersion = operation.transitionVersion + 1;
    await tx
      .update(controlTowerProvisioningOperations)
      .set({
        status: "provisioning",
        attemptCount,
        transitionVersion,
        lastError: null,
      })
      .where(eq(controlTowerProvisioningOperations.id, operation.id));
    await addProvisioningEvent(
      tx,
      operation.id,
      actor,
      operation.partnerId,
      "retry_started",
      operation.status,
      "provisioning",
      body.reason,
      { attemptCount },
    );
    await tx.insert(controlTowerAuditEvents).values(
      createControlTowerAuditEvent(
        actor,
        "provisioning.retry_started",
        "provisioning_operation",
        operation.id,
        "Started a safe retry of a failed onboarding operation.",
        { attemptCount },
      ),
    );
    return {
      id: operation.id,
      partnerId: operation.partnerId,
      requestPayload: operation.requestPayload,
      attemptCount,
      transitionVersion,
    };
  });

  try {
    await db.transaction(async (tx) => {
      const [operation] = await tx
        .select()
        .from(controlTowerProvisioningOperations)
        .where(eq(controlTowerProvisioningOperations.id, attempt.id))
        .for("update")
        .limit(1);
      if (
        !operation ||
        operation.status !== "provisioning" ||
        operation.transitionVersion !== attempt.transitionVersion
      ) {
        throw new RequestError("The retry was superseded by another operation.", 409);
      }
      const input = SubmitPartnerProvisioningBody.parse(attempt.requestPayload);
      const created = await createCustomerFromOperation(
        tx,
        attempt.partnerId,
        input,
        actor,
        attempt.id,
      );
      await tx
        .update(controlTowerProvisioningOperations)
        .set({
          customerId: created.customerId,
          status: created.status,
          transitionVersion: attempt.transitionVersion + 1,
          lastError: null,
        })
        .where(eq(controlTowerProvisioningOperations.id, attempt.id));
      await addProvisioningEvent(
        tx,
        attempt.id,
        actor,
        attempt.partnerId,
        "retry_succeeded",
        "provisioning",
        created.status,
        body.reason,
        { customerId: created.customerId, attemptCount: attempt.attemptCount },
      );
      await tx.insert(controlTowerAuditEvents).values(
        createControlTowerAuditEvent(
          actor,
          "provisioning.retried",
          "provisioning_operation",
          attempt.id,
          "Retried a recoverable customer onboarding operation.",
          { customerId: created.customerId, attemptCount: attempt.attemptCount },
        ),
      );
    });
  } catch {
    const safeError =
      "The retry could not complete the internal onboarding transaction. Correct the blocking condition and retry again.";
    await db.transaction(async (tx) => {
      const [operation] = await tx
        .select()
        .from(controlTowerProvisioningOperations)
        .where(eq(controlTowerProvisioningOperations.id, attempt.id))
        .for("update")
        .limit(1);
      if (
        !operation ||
        operation.status !== "provisioning" ||
        operation.transitionVersion !== attempt.transitionVersion
      ) {
        return;
      }
      await tx
        .update(controlTowerProvisioningOperations)
        .set({
          status: "failed",
          transitionVersion: attempt.transitionVersion + 1,
          lastError: safeError,
        })
        .where(eq(controlTowerProvisioningOperations.id, attempt.id));
      await addProvisioningEvent(
        tx,
        attempt.id,
        actor,
        attempt.partnerId,
        "retry_failed",
        "provisioning",
        "failed",
        "The retry transaction failed before creating a customer record.",
        { attemptCount: attempt.attemptCount },
      );
      await tx.insert(controlTowerAuditEvents).values(
        createControlTowerAuditEvent(
          actor,
          "provisioning.retry_failed",
          "provisioning_operation",
          attempt.id,
          "A retry did not create a customer record.",
          { attemptCount: attempt.attemptCount },
        ),
      );
    });
  }
  return db.transaction((tx) => summarizeOperation(tx, attempt.id));
}

async function handleTransition(
  operationId: string,
  body: ReturnType<typeof TransitionPartnerPortalProvisioningBody.parse>,
  actor: ReturnType<typeof controlTowerActorFromResponse>,
  isAdmin: boolean,
) {
  if (body.action === "retry") {
    return handleRetry(operationId, body, actor, isAdmin);
  }
  return db.transaction(async (tx) => {
    const operation = await loadOperationForActor(tx, actor.partnerId, operationId);
    if (operation.transitionVersion !== body.expectedVersion) {
      throw new RequestError("The operation changed; reload its latest state before acting.", 409);
    }
    const accessControl = operation.customerId
      ? (
          await tx
            .select()
            .from(controlTowerCustomerAccessControls)
            .where(eq(controlTowerCustomerAccessControls.customerId, operation.customerId))
            .for("update")
            .limit(1)
        )[0] ?? null
      : null;
    const [customerRecord] = operation.customerId
      ? await tx
          .select({ status: controlTowerCustomers.status })
          .from(controlTowerCustomers)
          .where(eq(controlTowerCustomers.id, operation.customerId))
          .limit(1)
      : [null];
    const allowed = isAdmin
      ? canAdminTransition(operation.status, body.action as ProvisioningAction)
      : canPartnerTransition(
          operation.status,
          body.action as ProvisioningAction,
          accessControl?.authority ?? null,
        );
    if (!allowed) {
      throw new RequestError("That action is not allowed from the current onboarding state.", 409);
    }
    const nextStatus =
      body.action === "approve"
        ? "approved"
        : body.action === "reject"
          ? "rejected"
          : body.action === "cancel"
            ? "cancelled"
          : body.action === "suspend"
            ? "suspended"
            : operation.customerId
              ? nextStatusForSelection(
                  (
                    await tx
                      .select({ id: controlTowerCustomerSelections.id })
                      .from(controlTowerCustomerSelections)
                      .where(
                        and(
                          eq(controlTowerCustomerSelections.customerId, operation.customerId),
                          eq(controlTowerCustomerSelections.isCurrent, true),
                        ),
                      )
                  ).length,
                )
              : "pending_configuration";
    const newAuthority =
      body.action === "suspend" || body.action === "reactivate"
        ? isAdmin
          ? "super_admin"
          : "partner"
        : undefined;
    if (operation.customerId && body.action === "suspend") {
      await tx
        .update(controlTowerCustomers)
        .set({ status: "suspended" })
        .where(eq(controlTowerCustomers.id, operation.customerId));
      await tx
        .insert(controlTowerCustomerAccessControls)
        .values({
          customerId: operation.customerId,
          authority: newAuthority!,
          reason: body.reason,
          previousStatus: customerRecord?.status ?? "inactive",
          changedByUserId: actor.userId,
          changedByEmail: actor.email,
        })
        .onConflictDoUpdate({
          target: controlTowerCustomerAccessControls.customerId,
          set: {
            authority: newAuthority!,
            reason: body.reason,
            previousStatus: customerRecord?.status ?? "inactive",
            changedByUserId: actor.userId,
            changedByEmail: actor.email,
            changedAt: new Date(),
          },
        });
    }
    if (operation.customerId && body.action === "reactivate") {
      await tx
        .update(controlTowerCustomers)
        .set({
          status: accessControl?.previousStatus === "active" ? "active" : "inactive",
        })
        .where(eq(controlTowerCustomers.id, operation.customerId));
      await tx
        .insert(controlTowerCustomerAccessControls)
        .values({
          customerId: operation.customerId,
          authority: newAuthority!,
          reason: body.reason,
          previousStatus: null,
          changedByUserId: actor.userId,
          changedByEmail: actor.email,
        })
        .onConflictDoUpdate({
          target: controlTowerCustomerAccessControls.customerId,
          set: {
            authority: newAuthority!,
            reason: body.reason,
            previousStatus: null,
            changedByUserId: actor.userId,
            changedByEmail: actor.email,
            changedAt: new Date(),
          },
        });
    }
    await tx
      .update(controlTowerProvisioningOperations)
      .set({
        status: nextStatus,
        transitionVersion: operation.transitionVersion + 1,
        lastError: null,
      })
      .where(eq(controlTowerProvisioningOperations.id, operation.id));
    await addProvisioningEvent(
      tx,
      operation.id,
      actor,
      operation.partnerId,
      body.action,
      operation.status,
      nextStatus,
      body.reason,
    );
    await tx.insert(controlTowerAuditEvents).values(
      createControlTowerAuditEvent(
        actor,
        `provisioning.${body.action}`,
        "provisioning_operation",
        operation.id,
        `Applied the ${body.action} action to a customer onboarding operation.`,
        {
          customerId: operation.customerId,
          fromStatus: operation.status,
          toStatus: nextStatus,
          reason: body.reason,
          authority: newAuthority ?? null,
        },
      ),
    );
    return loadOperationDetail(tx, operation.id);
  });
}

async function summarizeOperation(tx: Transaction, operationId: string) {
  const detail = await loadOperationDetail(tx, operationId);
  if (!detail) throw new RequestError("Provisioning operation not found.", 404);
  return detail;
}

router.get(
  "/control-tower/partner-portal/summary",
  requireControlTowerPermission("partner_portal:read"),
  async (_req, res): Promise<void> => {
    const actor = controlTowerActorFromResponse(res);
    if (!actor.partnerId) {
      res.status(400).json({ error: "Select a partner account before opening the partner portal." });
      return;
    }
    const summary = await db.transaction(async (tx) => {
      const partnerIds = await getPartnerScopeIds(tx, actor.partnerId!);
      const [partner] = await tx
        .select({ id: controlTowerPartners.id, name: controlTowerPartners.name })
        .from(controlTowerPartners)
        .where(eq(controlTowerPartners.id, actor.partnerId!))
        .limit(1);
      if (!partner) throw new RequestError("Partner account not found.", 404);
      const [customerCounts] = await tx
        .select({
          total: count(),
        })
        .from(controlTowerCustomers)
        .where(inArray(controlTowerCustomers.partnerId, partnerIds));
      const [activeCounts] = await tx
        .select({ total: count() })
        .from(controlTowerCustomers)
        .where(
          and(
            inArray(controlTowerCustomers.partnerId, partnerIds),
            eq(controlTowerCustomers.status, "active"),
          ),
        );
      const [suspendedCounts] = await tx
        .select({ total: count() })
        .from(controlTowerCustomers)
        .where(
          and(
            inArray(controlTowerCustomers.partnerId, partnerIds),
            eq(controlTowerCustomers.status, "suspended"),
          ),
        );
      const [inactiveCounts] = await tx
        .select({ total: count() })
        .from(controlTowerCustomers)
        .where(
          and(
            inArray(controlTowerCustomers.partnerId, partnerIds),
            eq(controlTowerCustomers.status, "inactive"),
          ),
        );
      const [failedCounts] = await tx
        .select({ total: count() })
        .from(controlTowerProvisioningOperations)
        .where(
          and(
            inArray(controlTowerProvisioningOperations.partnerId, partnerIds),
            eq(controlTowerProvisioningOperations.status, "failed"),
          ),
        );
      const [onboardingCounts] = await tx
        .select({ total: count() })
        .from(controlTowerProvisioningOperations)
        .where(
          and(
            inArray(controlTowerProvisioningOperations.partnerId, partnerIds),
            inArray(controlTowerProvisioningOperations.status, [
              "submitted",
              "validating",
              "approved",
              "provisioning",
              "pending_entitlement",
              "pending_configuration",
            ]),
          ),
        );
      const operationRows = await tx
        .select({ operation: controlTowerProvisioningOperations, customerName: controlTowerCustomers.organizationName })
        .from(controlTowerProvisioningOperations)
        .leftJoin(
          controlTowerCustomers,
          eq(controlTowerProvisioningOperations.customerId, controlTowerCustomers.id),
        )
        .where(inArray(controlTowerProvisioningOperations.partnerId, partnerIds))
        .orderBy(desc(controlTowerProvisioningOperations.createdAt))
        .limit(8);
      const lineage = [...(await getPartnerAncestorIds(tx, actor.partnerId!)), actor.partnerId!];
      const grants = await tx
        .select()
        .from(controlTowerEntitlementGrants)
        .where(inArray(controlTowerEntitlementGrants.partnerId, lineage));
      const activePlanGrants = grants.filter(
        (grant) => grant.planVersionId && getGrantEffectiveStatus(grant) === "active",
      );
      const versionIds = [
        ...new Set(activePlanGrants.map((grant) => grant.planVersionId).filter((id): id is string => !!id)),
      ];
      const planVersions = versionIds.length
        ? await tx
            .select({
              id: controlTowerPlanVersions.id,
              customerLimit: controlTowerPlanVersions.customerLimit,
              status: controlTowerPlanVersions.status,
            })
            .from(controlTowerPlanVersions)
            .where(inArray(controlTowerPlanVersions.id, versionIds))
        : [];
      const versionById = new Map(planVersions.map((version) => [version.id, version]));
      const limitByPartner = new Map<string, number>();
      for (const grant of activePlanGrants) {
        const version = versionById.get(grant.planVersionId!);
        if (!version || version.status === "draft" || version.customerLimit === null) {
          continue;
        }
        limitByPartner.set(
          grant.partnerId!,
          Math.min(
            limitByPartner.get(grant.partnerId!) ?? Number.MAX_SAFE_INTEGER,
            version.customerLimit,
          ),
        );
      }
      const limitUsage = await Promise.all(
        [...limitByPartner].map(async ([scopePartnerId, limit]) => {
          const scopeIds = await getPartnerScopeIds(tx, scopePartnerId);
          const [usage] = await tx
            .select({ total: count() })
            .from(controlTowerCustomers)
            .where(inArray(controlTowerCustomers.partnerId, scopeIds));
          const used = Number(usage?.total ?? 0);
          return {
            limit,
            remaining: Math.max(0, limit - used),
          };
        }),
      );
      const customerLimit = limitUsage.length
        ? Math.min(...limitUsage.map((entry) => entry.limit))
        : null;
      const availableCapacity = limitUsage.length
        ? Math.min(...limitUsage.map((entry) => entry.remaining))
        : null;
      const totalCustomers = Number(customerCounts?.total ?? 0);
      const brandingPolicy = await loadEffectiveBrandingPolicy(tx, actor.partnerId!);
      return {
        partnerId: partner.id,
        partnerName: partner.name,
        totalCustomers,
        activeCustomers: Number(activeCounts?.total ?? 0),
        inactiveCustomers: Number(inactiveCounts?.total ?? 0),
        onboardingCustomers: Number(onboardingCounts?.total ?? 0),
        suspendedCustomers: Number(suspendedCounts?.total ?? 0),
        failedProvisioning: Number(failedCounts?.total ?? 0),
        customerLimit,
        availableCapacity,
        brandingPolicy,
        recentOperations: operationRows.map((row) =>
          serializeOperation(row.operation, row.customerName),
        ),
      };
    });
    res.json(GetPartnerPortalSummaryResponse.parse(summary));
  },
);

router.get(
  "/control-tower/partner-portal/catalog",
  requireControlTowerPermission("partner_portal:read"),
  async (_req, res): Promise<void> => {
    const actor = controlTowerActorFromResponse(res);
    if (!actor.partnerId) {
      res.status(400).json({ error: "A partner assignment is required." });
      return;
    }
    const catalog = await db.transaction((tx) =>
      loadEffectiveCatalog(tx, actor.partnerId!),
    );
    res.json(
      ListPartnerPortalCatalogResponse.parse(
        catalog.map((entry) => ({
          id: entry.id,
          productId: entry.productId,
          productKey: entry.productKey,
          productName: entry.productName,
          productDescription: entry.productDescription,
          moduleId: entry.moduleId,
          moduleKey: entry.moduleKey,
          moduleName: entry.moduleName,
          moduleDescription: entry.moduleDescription,
          submoduleId: entry.submoduleId,
          submoduleKey: entry.submoduleKey,
          submoduleName: entry.submoduleName,
          submoduleDescription: entry.submoduleDescription,
          dependencies: entry.submoduleId
            ? entry.submoduleDependencies ?? []
            : entry.moduleDependencies ?? [],
          status: "active",
          available: true,
          unavailableReason: null,
        })),
      ),
    );
  },
);

router.get(
  "/control-tower/partner-portal/customers",
  requireControlTowerPermission("partner_portal:read"),
  async (req, res): Promise<void> => {
    const actor = controlTowerActorFromResponse(res);
    if (!actor.partnerId) {
      res.status(400).json({ error: "A partner assignment is required." });
      return;
    }
    const query = ListPartnerPortalCustomersQueryParams.safeParse(req.query);
    if (!query.success) {
      res.status(400).json({ error: query.error.message });
      return;
    }
    const { page, pageSize, status, search } = query.data;
    const items = await db.transaction(async (tx) => {
      const partnerIds = await getPartnerScopeIds(tx, actor.partnerId!);
      const filters = [inArray(controlTowerCustomers.partnerId, partnerIds)];
      if (status && status !== "any") {
        filters.push(eq(controlTowerCustomers.status, status));
      }
      if (search?.trim()) {
        const escaped = search.trim().replace(/[\\%_]/g, "\\$&");
        const searchConditions = [
          ilike(controlTowerCustomers.organizationName, `%${escaped}%`),
          ilike(controlTowerCustomers.contactEmail, `%${escaped}%`),
        ];
        if (
          /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
            search.trim(),
          )
        ) {
          searchConditions.push(eq(controlTowerCustomers.id, search.trim()));
        }
        filters.push(or(...searchConditions)!);
      }
      const where = and(...filters);
      const [total] = await tx
        .select({ total: count() })
        .from(controlTowerCustomers)
        .where(where);
      const sortColumn =
        query.data.sortBy === "status"
          ? controlTowerCustomers.status
          : query.data.sortBy === "createdAt"
            ? controlTowerCustomers.createdAt
            : controlTowerCustomers.organizationName;
      const order = query.data.direction === "desc" ? desc(sortColumn) : asc(sortColumn);
      const customers = await tx
        .select()
        .from(controlTowerCustomers)
        .where(where)
        .orderBy(order)
        .limit(pageSize)
        .offset((page - 1) * pageSize);
      const customerIds = customers.map((customer) => customer.id);
      const tasks = customerIds.length
        ? await tx
            .select()
            .from(controlTowerCustomerOnboardingTasks)
            .where(inArray(controlTowerCustomerOnboardingTasks.customerId, customerIds))
        : [];
      const selections = customerIds.length
        ? await tx
            .select()
            .from(controlTowerCustomerSelections)
        .where(
          and(
            inArray(controlTowerCustomerSelections.customerId, customerIds),
            eq(controlTowerCustomerSelections.isCurrent, true),
          ),
        )
        : [];
      const operations = customerIds.length
        ? await tx
            .select()
            .from(controlTowerProvisioningOperations)
            .where(inArray(controlTowerProvisioningOperations.customerId, customerIds))
            .orderBy(desc(controlTowerProvisioningOperations.createdAt))
        : [];
      return {
        customers,
        total: Number(total?.total ?? 0),
        tasks,
        selections,
        operations,
      };
    });
    const tasksByCustomer = new Map<string, typeof items.tasks>();
    for (const task of items.tasks) {
      const list = tasksByCustomer.get(task.customerId) ?? [];
      list.push(task);
      tasksByCustomer.set(task.customerId, list);
    }
    const selectionsByCustomer = new Map<string, typeof items.selections>();
    for (const selection of items.selections) {
      const list = selectionsByCustomer.get(selection.customerId) ?? [];
      list.push(selection);
      selectionsByCustomer.set(selection.customerId, list);
    }
    const latestOp = new Map<string, typeof items.operations[number]>();
    for (const operation of items.operations) {
      if (operation.customerId && !latestOp.has(operation.customerId)) {
        latestOp.set(operation.customerId, operation);
      }
    }
    res.json(
      ListPartnerPortalCustomersResponse.parse({
        items: items.customers.map((customer) => {
          const customerTasks = tasksByCustomer.get(customer.id) ?? [];
          const customerSelections = selectionsByCustomer.get(customer.id) ?? [];
          return {
            id: customer.id,
            organizationName: customer.organizationName,
            contactName: customer.contactName,
            contactEmail: customer.contactEmail,
            partnerId: customer.partnerId,
            customerType: customer.customerType,
            status: customer.status,
            onboardingStatus: latestOp.get(customer.id)?.status ?? null,
            progressPercent: onboardingProgress(customerTasks),
            operationallyActive: isOperationallyActive(
              customer.status,
              customerSelections.map((selection) => selection.status),
              customerTasks,
            ),
            createdAt: customer.createdAt.toISOString(),
            updatedAt: customer.updatedAt.toISOString(),
          };
        }),
        page,
        pageSize,
        total: items.total,
      }),
    );
  },
);

router.get(
  "/control-tower/partner-portal/provisioning",
  requireControlTowerPermission("partner_portal:read"),
  async (_req, res): Promise<void> => {
    const actor = controlTowerActorFromResponse(res);
    if (!actor.partnerId) {
      res.status(400).json({ error: "A partner assignment is required." });
      return;
    }
    const partnerIds = await db.transaction((tx) =>
      getPartnerScopeIds(tx, actor.partnerId!),
    );
    const rows = await db
      .select({
        operation: controlTowerProvisioningOperations,
        customerName: controlTowerCustomers.organizationName,
      })
      .from(controlTowerProvisioningOperations)
      .leftJoin(
        controlTowerCustomers,
        eq(controlTowerProvisioningOperations.customerId, controlTowerCustomers.id),
      )
      .where(inArray(controlTowerProvisioningOperations.partnerId, partnerIds))
      .orderBy(desc(controlTowerProvisioningOperations.createdAt));
    res.json(
      ListPartnerPortalProvisioningResponse.parse(
        rows.map((row) => serializeOperation(row.operation, row.customerName)),
      ),
    );
  },
);

router.patch(
  "/control-tower/partner-portal/customers/:id",
  requireControlTowerPermission("partner_portal:manage"),
  async (req, res): Promise<void> => {
    const params = UpdatePartnerPortalCustomerParams.safeParse(req.params);
    const parsed = UpdatePartnerPortalCustomerBody.safeParse(req.body);
    if (!params.success || !parsed.success) {
      res.status(400).json({ error: parsed.error?.message ?? params.error?.message ?? "Invalid request." });
      return;
    }
    if (!Object.keys(parsed.data).length) {
      res.status(400).json({ error: "Provide at least one customer field to update." });
      return;
    }
    const actor = controlTowerActorFromResponse(res);
    if (!actor.partnerId) {
      res.status(400).json({ error: "A partner assignment is required." });
      return;
    }
    try {
      const detail = await db.transaction(async (tx) => {
        const scope = await getPartnerScopeIds(tx, actor.partnerId!);
        const [customer] = await tx
          .select()
          .from(controlTowerCustomers)
          .where(eq(controlTowerCustomers.id, params.data.id))
          .limit(1);
        if (!customer?.partnerId || !scope.includes(customer.partnerId)) {
          throw new RequestError("Customer not found in the authorized partner scope.", 404);
        }
        const [profile] = await tx
          .select()
          .from(controlTowerCustomerProfiles)
          .where(eq(controlTowerCustomerProfiles.customerId, customer.id))
          .limit(1);
        if (!profile) {
          throw new RequestError("Customer onboarding profile not found.", 404);
        }
        const [operation] = await tx
          .select()
          .from(controlTowerProvisioningOperations)
          .where(eq(controlTowerProvisioningOperations.customerId, customer.id))
          .orderBy(desc(controlTowerProvisioningOperations.createdAt))
          .limit(1);
        if (!operation) {
          throw new RequestError("Customer onboarding history not found.", 404);
        }
        if (["cancelled", "suspended"].includes(operation.status)) {
          throw new RequestError("Cancelled or suspended onboarding records must be reactivated before editing.", 409);
        }

        const body = parsed.data;
        await assertNoPossibleDuplicate(tx, scope, {
          organizationName: body.organizationName ?? customer.organizationName,
          contactEmail: body.contactEmail ?? customer.contactEmail ?? "",
        }, customer.id);
        const nextProfile = {
          whiteLabelEnabled: body.whiteLabelEnabled ?? profile.whiteLabelEnabled,
          preferredSubdomain:
            body.preferredSubdomain === undefined
              ? profile.preferredSubdomain
              : body.preferredSubdomain,
          customDomainRequest:
            body.customDomainRequest === undefined
              ? profile.customDomainRequest
              : body.customDomainRequest,
          primaryColor:
            body.primaryColor === undefined ? profile.primaryColor : body.primaryColor,
          secondaryColor:
            body.secondaryColor === undefined
              ? profile.secondaryColor
              : body.secondaryColor,
        };
        assertWithinPolicy(
          nextProfile,
          await loadEffectiveBrandingPolicy(tx, customer.partnerId),
        );
        assertBrandingReferencesArePaths(
          body.customerLogoReference === undefined
            ? profile.customerLogoReference
            : body.customerLogoReference,
          body.faviconReference === undefined
            ? profile.faviconReference
            : body.faviconReference,
        );

        let selectionChanged = false;
        if (body.selections !== undefined) {
          await validateSelections(tx, customer.partnerId, {
            selections: body.selections,
          });
          const currentSelections = await tx
            .select()
            .from(controlTowerCustomerSelections)
            .where(
              and(
                eq(controlTowerCustomerSelections.customerId, customer.id),
                eq(controlTowerCustomerSelections.isCurrent, true),
              ),
            );
          const currentKeys = currentSelections
            .map((selection) => selection.selectionKey)
            .sort();
          const nextKeys = body.selections
            .map((selection) =>
              selectionScopeKey(
                selection.productId,
                selection.moduleId,
                selection.submoduleId,
              ),
            )
            .sort();
          selectionChanged =
            currentKeys.length !== nextKeys.length ||
            currentKeys.some((key, index) => key !== nextKeys[index]);
          if (selectionChanged) {
            await tx
              .update(controlTowerCustomerSelections)
              .set({ isCurrent: false })
              .where(
                and(
                  eq(controlTowerCustomerSelections.customerId, customer.id),
                  eq(controlTowerCustomerSelections.isCurrent, true),
                ),
              );
            await tx.insert(controlTowerCustomerSelections).values(
              body.selections.map((selection) => ({
                customerId: customer.id,
                productId: selection.productId,
                moduleId: selection.moduleId ?? null,
                submoduleId: selection.submoduleId ?? null,
                selectionKey: selectionScopeKey(
                  selection.productId,
                  selection.moduleId,
                  selection.submoduleId,
                ),
                status: "pending_entitlement",
                isCurrent: true,
                createdByUserId: actor.userId,
                createdByEmail: actor.email,
              })),
            );
            await tx
              .update(controlTowerCustomerOnboardingTasks)
              .set({
                status: "pending",
                completedByUserId: null,
                completedByEmail: null,
                completedAt: null,
              })
              .where(
                and(
                  eq(controlTowerCustomerOnboardingTasks.customerId, customer.id),
                  inArray(controlTowerCustomerOnboardingTasks.taskKey, [
                    "entitlement_approval",
                    "product_integration",
                    "final_activation",
                  ]),
                ),
              );
            await tx
              .update(controlTowerCustomers)
              .set({ status: "inactive" })
              .where(eq(controlTowerCustomers.id, customer.id));
            const nextStatus = nextStatusForSelection(body.selections.length);
            await tx
              .update(controlTowerProvisioningOperations)
              .set({
                status: nextStatus,
                transitionVersion: operation.transitionVersion + 1,
                lastError: null,
              })
              .where(eq(controlTowerProvisioningOperations.id, operation.id));
            await addProvisioningEvent(
              tx,
              operation.id,
              actor,
              operation.partnerId,
              "customer_selections_updated",
              operation.status,
              nextStatus,
              "Partner changed the intended product and module selections; entitlement and activation checks were reset.",
              { selectionCount: body.selections.length },
            );
          }
        }

        await tx
          .update(controlTowerCustomers)
          .set({
            ...(body.organizationName !== undefined
              ? { organizationName: body.organizationName }
              : {}),
            ...(body.contactName !== undefined ? { contactName: body.contactName } : {}),
            ...(body.contactEmail !== undefined
              ? { contactEmail: body.contactEmail }
              : {}),
            ...(body.customerType !== undefined
              ? { customerType: body.customerType }
              : {}),
            ...(body.onboardingNotes !== undefined
              ? { notes: body.onboardingNotes }
              : {}),
            ...(body.contactName !== undefined
              ? { contactName: body.contactName }
              : {}),
          })
          .where(eq(controlTowerCustomers.id, customer.id));
        await tx
          .update(controlTowerCustomerProfiles)
          .set({
            legalName:
              body.legalName === undefined ? profile.legalName : body.legalName,
            industry: body.industry === undefined ? profile.industry : body.industry,
            contactPhone:
              body.contactPhone === undefined
                ? profile.contactPhone
                : body.contactPhone,
            country: body.country ?? profile.country,
            state: body.state === undefined ? profile.state : body.state,
            city: body.city ?? profile.city,
            businessAddress:
              body.businessAddress === undefined
                ? profile.businessAddress
                : body.businessAddress,
            expectedUserCount:
              body.expectedUserCount === undefined
                ? profile.expectedUserCount
                : body.expectedUserCount,
            expectedBranchCount:
              body.expectedBranchCount === undefined
                ? profile.expectedBranchCount
                : body.expectedBranchCount,
            administratorName:
              body.administratorName === undefined
                ? profile.administratorName
                : body.administratorName,
            administratorEmail:
              body.administratorEmail === undefined
                ? profile.administratorEmail
                : body.administratorEmail,
            onboardingNotes:
              body.onboardingNotes === undefined
                ? profile.onboardingNotes
                : body.onboardingNotes,
            customerLogoReference:
              body.customerLogoReference === undefined
                ? profile.customerLogoReference
                : body.customerLogoReference,
            brandName:
              body.brandName === undefined ? profile.brandName : body.brandName,
            primaryColor: nextProfile.primaryColor,
            secondaryColor: nextProfile.secondaryColor,
            faviconReference:
              body.faviconReference === undefined
                ? profile.faviconReference
                : body.faviconReference,
            preferredSubdomain: nextProfile.preferredSubdomain,
            customDomainRequest: nextProfile.customDomainRequest,
            customDomainStatus:
              body.customDomainRequest === undefined
                ? profile.customDomainStatus
                : body.customDomainRequest
                  ? "requested"
                  : "none",
            whiteLabelEnabled: nextProfile.whiteLabelEnabled,
          })
          .where(eq(controlTowerCustomerProfiles.customerId, customer.id));
        const changedFields = Object.keys(body).filter(
          (key) => key !== "selections",
        );
        await tx.insert(controlTowerAuditEvents).values(
          createControlTowerAuditEvent(
            actor,
            "customer.onboarding_profile_updated",
            "customer",
            customer.id,
            "Partner updated customer onboarding details and branding references.",
            {
              changedFields,
              selectionsChanged: selectionChanged,
              selectionCount: body.selections?.length,
            },
          ),
        );
        return summarizeOperation(tx, operation.id);
      });
      res.json(UpdatePartnerPortalCustomerResponse.parse(detail));
    } catch (error) {
      if (error instanceof RequestError) {
        res.status(error.statusCode).json({ error: error.message });
        return;
      }
      throw error;
    }
  },
);

router.post(
  "/control-tower/partner-portal/provisioning",
  requireControlTowerPermission("partner_portal:manage"),
  async (req, res): Promise<void> => {
    const parsed = SubmitPartnerProvisioningBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }
    const actor = controlTowerActorFromResponse(res);
    if (!actor.partnerId) {
      res.status(400).json({ error: "A partner assignment is required." });
      return;
    }
    const input = parsed.data;
    const existing = await db
      .select()
      .from(controlTowerProvisioningOperations)
      .where(
        and(
          eq(controlTowerProvisioningOperations.partnerId, actor.partnerId),
          eq(controlTowerProvisioningOperations.idempotencyKey, input.idempotencyKey),
        ),
      )
      .limit(1);
    if (existing.length) {
      const operation = existing[0];
      assertPartnerScope(actor.partnerId, operation.partnerId);
      if (jsonKey(operation.requestPayload) !== jsonKey(input)) {
        res.status(409).json({ error: "This idempotency key was already used for different onboarding data." });
        return;
      }
      const detail = await db.transaction((tx) =>
        summarizeOperation(tx, operation.id),
      );
      res.json(SubmitPartnerProvisioningResponse.parse(detail));
      return;
    }
    try {
      const operationId = await db.transaction(async (tx) => {
        const [partner] = await tx
          .select({ id: controlTowerPartners.id, status: controlTowerPartners.status })
          .from(controlTowerPartners)
          .where(eq(controlTowerPartners.id, actor.partnerId!))
          .limit(1);
        if (!partner || partner.status !== "active") {
          throw new RequestError("The assigned partner is not active.", 403);
        }
        const [operation] = await tx
          .insert(controlTowerProvisioningOperations)
          .values({
            idempotencyKey: input.idempotencyKey,
            partnerId: actor.partnerId,
            requestPayload: input,
            status: "validating",
            attemptCount: 1,
            transitionVersion: 1,
            createdByUserId: actor.userId,
            createdByEmail: actor.email,
            createdByRoleKey: actor.roleKey,
          })
          .returning();
        await addProvisioningEvent(
          tx,
          operation.id,
          actor,
          actor.partnerId,
          "submitted",
          null,
          "validating",
          "Partner submitted the reviewed onboarding request.",
        );
        const created = await createCustomerFromOperation(
          tx,
          actor.partnerId!,
          input,
          actor,
          operation.id,
        );
        await tx
          .update(controlTowerProvisioningOperations)
          .set({
            customerId: created.customerId,
            status: created.status,
            transitionVersion: 2,
          })
          .where(eq(controlTowerProvisioningOperations.id, operation.id));
        await addProvisioningEvent(
          tx,
          operation.id,
          actor,
          actor.partnerId,
          "validated",
          "validating",
          created.status,
          "Control Tower customer record and pending onboarding tasks were created.",
          { customerId: created.customerId },
        );
        return operation.id;
      });
      const detail = await db.transaction((tx) =>
        summarizeOperation(tx, operationId),
      );
      res.status(201).json(SubmitPartnerProvisioningResponse.parse(detail));
    } catch (error) {
      if (error instanceof RequestError) {
        res.status(error.statusCode).json({ error: error.message });
        return;
      }
      const concurrent = await db
        .select()
        .from(controlTowerProvisioningOperations)
        .where(
          and(
            eq(controlTowerProvisioningOperations.partnerId, actor.partnerId),
            eq(controlTowerProvisioningOperations.idempotencyKey, input.idempotencyKey),
          ),
        )
        .limit(1)
        .catch(() => []);
      if (concurrent.length) {
        if (jsonKey(concurrent[0].requestPayload) !== jsonKey(input)) {
          res.status(409).json({ error: "This idempotency key was already used for different onboarding data." });
          return;
        }
        const detail = await db.transaction((tx) =>
          summarizeOperation(tx, concurrent[0].id),
        );
        res.json(SubmitPartnerProvisioningResponse.parse(detail));
        return;
      }
      const message =
        "The Control Tower could not complete the internal onboarding transaction. Retry or contact an administrator.";
      try {
        const failedId = await db.transaction(async (tx) => {
          const [failed] = await tx
            .insert(controlTowerProvisioningOperations)
            .values({
              idempotencyKey: input.idempotencyKey,
              partnerId: actor.partnerId,
              requestPayload: input,
              status: "failed",
              attemptCount: 1,
              transitionVersion: 1,
              lastError: message,
              createdByUserId: actor.userId,
              createdByEmail: actor.email,
              createdByRoleKey: actor.roleKey,
            })
            .returning();
          await tx.insert(controlTowerProvisioningEvents).values({
            operationId: failed.id,
            action: "submission_failed",
            fromStatus: "validating",
            toStatus: "failed",
            reason: "The internal provisioning transaction did not complete.",
            actorUserId: actor.userId,
            actorEmail: actor.email,
            actorRoleKey: actor.roleKey,
            partnerId: actor.partnerId,
            metadata: { retryable: true },
          });
          await tx.insert(controlTowerAuditEvents).values(
            createControlTowerAuditEvent(
              actor,
              "provisioning.failed",
              "provisioning_operation",
              failed.id,
              "A customer onboarding operation failed before creating a customer record.",
              { retryable: true },
            ),
          );
          return failed.id;
        });
        const detail = await db.transaction((tx) =>
          summarizeOperation(tx, failedId),
        );
        res.status(201).json(SubmitPartnerProvisioningResponse.parse(detail));
      } catch {
        res.status(500).json({ error: "The onboarding request could not be saved. No customer record was created." });
      }
    }
  },
);

router.get(
  "/control-tower/partner-portal/provisioning/:id",
  requireControlTowerPermission("partner_portal:read"),
  async (req, res): Promise<void> => {
    const params = GetPartnerPortalProvisioningParams.safeParse(req.params);
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }
    const actor = controlTowerActorFromResponse(res);
    try {
      const detail = await db.transaction(async (tx) => {
        const op = await loadOperationForActor(tx, actor.partnerId, params.data.id);
        return summarizeOperation(tx, op.id);
      });
      res.json(GetPartnerPortalProvisioningResponse.parse(detail));
    } catch (error) {
      if (error instanceof RequestError) {
        res.status(error.statusCode).json({ error: error.message });
        return;
      }
      throw error;
    }
  },
);

router.patch(
  "/control-tower/partner-portal/provisioning/:id/transition",
  requireControlTowerPermission("partner_portal:manage"),
  async (req, res): Promise<void> => {
    const params = TransitionPartnerPortalProvisioningParams.safeParse(req.params);
    const parsed = TransitionPartnerPortalProvisioningBody.safeParse(req.body);
    if (!params.success || !parsed.success) {
      res.status(400).json({ error: parsed.error?.message ?? params.error?.message ?? "Invalid request." });
      return;
    }
    const actor = controlTowerActorFromResponse(res);
    try {
      const detail = await handleTransition(params.data.id, parsed.data, actor, false);
      res.json(TransitionPartnerPortalProvisioningResponse.parse(detail));
    } catch (error) {
      if (error instanceof RequestError) {
        res.status(error.statusCode).json({ error: error.message });
        return;
      }
      throw error;
    }
  },
);

router.patch(
  "/control-tower/partner-portal/tasks/:id",
  requireControlTowerPermission("partner_portal:manage"),
  async (req, res): Promise<void> => {
    const params = UpdatePartnerOnboardingTaskParams.safeParse(req.params);
    const parsed = UpdatePartnerOnboardingTaskBody.safeParse(req.body);
    if (!params.success || !parsed.success) {
      res.status(400).json({ error: parsed.error?.message ?? params.error?.message ?? "Invalid request." });
      return;
    }
    const actor = controlTowerActorFromResponse(res);
    if (!actor.partnerId) {
      res.status(400).json({ error: "A partner assignment is required." });
      return;
    }
    try {
      const task = await db.transaction(async (tx) => {
        const [current] = await tx
          .select({
            task: controlTowerCustomerOnboardingTasks,
            partnerId: controlTowerCustomers.partnerId,
          })
          .from(controlTowerCustomerOnboardingTasks)
          .innerJoin(
            controlTowerCustomers,
            eq(controlTowerCustomerOnboardingTasks.customerId, controlTowerCustomers.id),
          )
          .where(eq(controlTowerCustomerOnboardingTasks.id, params.data.id))
          .for("update")
          .limit(1);
        if (!current || !current.partnerId) {
          throw new RequestError("Onboarding task not found.", 404);
        }
        const scope = await getPartnerScopeIds(tx, actor.partnerId!);
        if (!scope.includes(current.partnerId)) {
          throw new RequestError("Onboarding task not found.", 404);
        }
        if (
          ["entitlement_approval", "product_integration", "final_activation"].includes(
            current.task.taskKey,
          )
        ) {
          throw new RequestError(
            "This task requires Super Admin or product-owner confirmation; partner users cannot mark it complete.",
            403,
          );
        }
        if (parsed.data.status === "skipped" && current.task.required) {
          throw new RequestError("Required onboarding tasks cannot be skipped.", 400);
        }
        const [updated] = await tx
          .update(controlTowerCustomerOnboardingTasks)
          .set({
            status: parsed.data.status,
            completedByUserId:
              parsed.data.status === "completed" ? actor.userId : null,
            completedByEmail:
              parsed.data.status === "completed" ? actor.email : null,
            completedAt:
              parsed.data.status === "completed" ? new Date() : null,
          })
          .where(eq(controlTowerCustomerOnboardingTasks.id, current.task.id))
          .returning();
        await tx.insert(controlTowerAuditEvents).values(
          createControlTowerAuditEvent(
            actor,
            "customer.onboarding_task_updated",
            "onboarding_task",
            updated.id,
            "Updated a customer onboarding task.",
            {
              customerId: updated.customerId,
              taskKey: updated.taskKey,
              status: updated.status,
              reason: parsed.data.reason,
            },
          ),
        );
        return updated;
      });
      res.json(
        UpdatePartnerOnboardingTaskResponse.parse({
          ...task,
          completedAt: task.completedAt?.toISOString() ?? null,
        }),
      );
    } catch (error) {
      if (error instanceof RequestError) {
        res.status(error.statusCode).json({ error: error.message });
        return;
      }
      throw error;
    }
  },
);

router.get(
  "/control-tower/provisioning",
  requireControlTowerPermission("provisioning:read"),
  async (req, res): Promise<void> => {
    const query = ListControlTowerProvisioningQueryParams.safeParse(req.query);
    if (!query.success) {
      res.status(400).json({ error: query.error.message });
      return;
    }
    const filters = [];
    if (query.data.partnerId) {
      filters.push(eq(controlTowerProvisioningOperations.partnerId, query.data.partnerId));
    }
    if (query.data.status) {
      filters.push(eq(controlTowerProvisioningOperations.status, query.data.status));
    }
    const rows = await db
      .select({
        operation: controlTowerProvisioningOperations,
        customerName: controlTowerCustomers.organizationName,
      })
      .from(controlTowerProvisioningOperations)
      .leftJoin(
        controlTowerCustomers,
        eq(controlTowerProvisioningOperations.customerId, controlTowerCustomers.id),
      )
      .where(filters.length ? and(...filters) : undefined)
      .orderBy(desc(controlTowerProvisioningOperations.createdAt));
    res.json(
      ListControlTowerProvisioningResponse.parse(
        rows.map((row) => serializeOperation(row.operation, row.customerName)),
      ),
    );
  },
);

router.get(
  "/control-tower/provisioning/:id",
  requireControlTowerPermission("provisioning:read"),
  async (req, res): Promise<void> => {
    const params = GetControlTowerProvisioningParams.safeParse(req.params);
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }
    const detail = await db.transaction((tx) =>
      loadOperationDetail(tx, params.data.id),
    );
    if (!detail) {
      res.status(404).json({ error: "Provisioning operation not found." });
      return;
    }
    res.json(GetControlTowerProvisioningResponse.parse(detail));
  },
);

router.patch(
  "/control-tower/provisioning/tasks/:id",
  requireControlTowerPermission("provisioning:manage"),
  async (req, res): Promise<void> => {
    const params = UpdateControlTowerOnboardingTaskParams.safeParse(req.params);
    const parsed = UpdateControlTowerOnboardingTaskBody.safeParse(req.body);
    if (!params.success || !parsed.success) {
      res.status(400).json({ error: parsed.error?.message ?? params.error?.message ?? "Invalid request." });
      return;
    }
    const actor = controlTowerActorFromResponse(res);
    try {
      const task = await db.transaction(async (tx) => {
        const [current] = await tx
          .select({
            task: controlTowerCustomerOnboardingTasks,
            customer: controlTowerCustomers,
            operation: controlTowerProvisioningOperations,
          })
          .from(controlTowerCustomerOnboardingTasks)
          .innerJoin(
            controlTowerCustomers,
            eq(controlTowerCustomerOnboardingTasks.customerId, controlTowerCustomers.id),
          )
          .innerJoin(
            controlTowerProvisioningOperations,
            eq(controlTowerProvisioningOperations.customerId, controlTowerCustomers.id),
          )
          .where(eq(controlTowerCustomerOnboardingTasks.id, params.data.id))
          .for("update")
          .limit(1);
        if (!current) throw new RequestError("Onboarding task not found.", 404);
        if (parsed.data.status === "skipped" && current.task.required) {
          throw new RequestError("Required onboarding tasks cannot be skipped.", 400);
        }
        if (parsed.data.status === "completed") {
          if (current.task.taskKey === "entitlement_approval") {
            const selections = await tx
              .select()
              .from(controlTowerCustomerSelections)
              .where(
                and(
                  eq(controlTowerCustomerSelections.customerId, current.customer.id),
                  eq(controlTowerCustomerSelections.isCurrent, true),
                ),
              );
            const grants = await tx
              .select()
              .from(controlTowerEntitlementGrants)
              .where(
                and(
                  eq(controlTowerEntitlementGrants.customerId, current.customer.id),
                  eq(controlTowerEntitlementGrants.status, "active"),
                ),
              );
            const activeGrantKeys = new Set(
              grants
                .filter((grant) => getGrantEffectiveStatus(grant) === "active")
                .map((grant) =>
                  selectionScopeKey(grant.productId, grant.moduleId, grant.submoduleId),
                ),
            );
            if (
              !selections.length ||
              selections.some(
                (selection) =>
                  !activeGrantKeys.has(
                    selectionScopeKey(
                      selection.productId,
                      selection.moduleId,
                      selection.submoduleId,
                    ),
                  ),
              )
            ) {
              throw new RequestError(
                "Every selected product and module needs a currently active customer entitlement before this task can be completed.",
                409,
              );
            }
            await tx
              .update(controlTowerCustomerSelections)
              .set({ status: "pending_integration" })
              .where(
                and(
                  eq(controlTowerCustomerSelections.customerId, current.customer.id),
                  eq(controlTowerCustomerSelections.isCurrent, true),
                ),
              );
          }
          if (current.task.taskKey === "product_integration") {
            throw new RequestError(
              "No product integration adapter is registered for this Control Tower. This task cannot be completed manually.",
              409,
            );
          }
          if (current.task.taskKey === "final_activation") {
            const otherTasks = await tx
              .select()
              .from(controlTowerCustomerOnboardingTasks)
              .where(eq(controlTowerCustomerOnboardingTasks.customerId, current.customer.id));
            const selections = await tx
              .select()
              .from(controlTowerCustomerSelections)
              .where(
                and(
                  eq(controlTowerCustomerSelections.customerId, current.customer.id),
                  eq(controlTowerCustomerSelections.isCurrent, true),
                ),
              );
            if (
              otherTasks.some(
                (candidate) =>
                  candidate.id !== current.task.id &&
                  candidate.required &&
                  candidate.status !== "completed",
              ) ||
              !selections.length ||
              selections.some((selection) => selection.status !== "active") ||
              current.customer.status === "suspended"
            ) {
              throw new RequestError(
                "Activation requires every required task, entitlement, and product integration to be verified first.",
                409,
              );
            }
            await tx
              .update(controlTowerCustomers)
              .set({ status: "active" })
              .where(eq(controlTowerCustomers.id, current.customer.id));
            await tx
              .update(controlTowerProvisioningOperations)
              .set({
                status: "provisioned",
                transitionVersion: current.operation.transitionVersion + 1,
                lastError: null,
              })
              .where(eq(controlTowerProvisioningOperations.id, current.operation.id));
            await addProvisioningEvent(
              tx,
              current.operation.id,
              actor,
              current.operation.partnerId,
              "final_activation",
              current.operation.status,
              "provisioned",
              "Super Admin confirmed required onboarding checks and activated the customer.",
              { customerId: current.customer.id },
            );
          }
        }
        if (
          current.task.taskKey === "final_activation" &&
          parsed.data.status !== "completed" &&
          current.customer.status === "active"
        ) {
          await tx
            .update(controlTowerCustomers)
            .set({ status: "inactive" })
            .where(eq(controlTowerCustomers.id, current.customer.id));
          await tx
            .update(controlTowerProvisioningOperations)
            .set({
              status: "pending_configuration",
              transitionVersion: current.operation.transitionVersion + 1,
            })
            .where(eq(controlTowerProvisioningOperations.id, current.operation.id));
          await addProvisioningEvent(
            tx,
            current.operation.id,
            actor,
            current.operation.partnerId,
            "final_activation_reverted",
            current.operation.status,
            "pending_configuration",
            parsed.data.reason,
            { customerId: current.customer.id },
          );
        }
        const [updated] = await tx
          .update(controlTowerCustomerOnboardingTasks)
          .set({
            status: parsed.data.status,
            completedByUserId:
              parsed.data.status === "completed" ? actor.userId : null,
            completedByEmail:
              parsed.data.status === "completed" ? actor.email : null,
            completedAt:
              parsed.data.status === "completed" ? new Date() : null,
          })
          .where(eq(controlTowerCustomerOnboardingTasks.id, current.task.id))
          .returning();
        await tx.insert(controlTowerAuditEvents).values(
          createControlTowerAuditEvent(
            actor,
            "customer.onboarding_task_updated",
            "onboarding_task",
            updated.id,
            "A Super Admin updated a customer onboarding task.",
            {
              customerId: updated.customerId,
              taskKey: updated.taskKey,
              status: updated.status,
              reason: parsed.data.reason,
            },
          ),
        );
        return updated;
      });
      res.json(
        UpdateControlTowerOnboardingTaskResponse.parse({
          ...task,
          completedAt: task.completedAt?.toISOString() ?? null,
        }),
      );
    } catch (error) {
      if (error instanceof RequestError) {
        res.status(error.statusCode).json({ error: error.message });
        return;
      }
      throw error;
    }
  },
);

router.patch(
  "/control-tower/provisioning/:id/transition",
  requireControlTowerPermission("provisioning:manage"),
  async (req, res): Promise<void> => {
    const params = TransitionControlTowerProvisioningParams.safeParse(req.params);
    const parsed = TransitionControlTowerProvisioningBody.safeParse(req.body);
    if (!params.success || !parsed.success) {
      res.status(400).json({ error: parsed.error?.message ?? params.error?.message ?? "Invalid request." });
      return;
    }
    const actor = controlTowerActorFromResponse(res);
    try {
      const detail = await handleTransition(params.data.id, parsed.data, actor, true);
      res.json(TransitionControlTowerProvisioningResponse.parse(detail));
    } catch (error) {
      if (error instanceof RequestError) {
        res.status(error.statusCode).json({ error: error.message });
        return;
      }
      throw error;
    }
  },
);

export default router;
