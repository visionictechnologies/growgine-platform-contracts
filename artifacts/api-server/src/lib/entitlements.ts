export type EntitlementScopeType = "partner" | "customer";

export interface EntitlementScope {
  type: EntitlementScopeType;
  id: string;
  status: string;
  partnerId?: string | null;
  partnerStatus?: string | null;
  partnerTier?: string | null;
  tier?: string | null;
  customerType?: string | null;
}

export interface EntitlementGrantSnapshot {
  id: string;
  customerId: string | null;
  partnerId: string | null;
  grantingPartnerId: string | null;
  productId: string;
  moduleId: string | null;
  submoduleId: string | null;
  planVersionId: string | null;
  source: string;
  status: string;
  startsAt: Date | string;
  expiresAt: Date | string | null;
}

export interface EntitlementPlanSnapshot {
  id: string;
  status: string;
  userLimit: number | null;
  branchLimit: number | null;
  customerLimit: number | null;
  usageLimits: Record<string, number>;
  allowedPartnerTiers: string[];
  allowedCustomerTypes: string[];
}

export interface EntitlementProductSnapshot {
  id: string;
  status: string;
}

export interface EntitlementModuleSnapshot {
  id: string;
  key: string;
  status: string;
  productIds: string[];
  dependencies: string[];
}

export interface EntitlementSubmoduleSnapshot {
  id: string;
  key: string;
  moduleId: string;
  status: string;
  dependencies: string[];
}

export function planVersionEligibleForScope(
  plan: Pick<EntitlementPlanSnapshot, "allowedPartnerTiers" | "allowedCustomerTypes">,
  scope: EntitlementScope,
): boolean {
  if (plan.allowedPartnerTiers.length > 0) {
    if (
      scope.type === "partner" &&
      !plan.allowedPartnerTiers.includes(scope.tier ?? "standard")
    ) {
      return false;
    }
    if (
      scope.type === "customer" &&
      (!scope.partnerId ||
        !plan.allowedPartnerTiers.includes(scope.partnerTier ?? "standard"))
    ) {
      return false;
    }
  }
  return !(
    plan.allowedCustomerTypes.length > 0 &&
    scope.type === "customer" &&
    !plan.allowedCustomerTypes.includes(scope.customerType ?? "standard")
  );
}

export function hasReachedCustomerLimit(
  existingCustomerCount: number,
  customerLimit: number | null,
): boolean {
  return customerLimit !== null && existingCustomerCount >= customerLimit;
}

export interface EntitlementResolutionInput {
  scope: EntitlementScope;
  productId: string;
  moduleId?: string | null;
  submoduleId?: string | null;
  grants: EntitlementGrantSnapshot[];
  plans: EntitlementPlanSnapshot[];
  products: EntitlementProductSnapshot[];
  modules: EntitlementModuleSnapshot[];
  submodules: EntitlementSubmoduleSnapshot[];
  now?: Date;
}

export interface EntitlementDecision {
  allowed: boolean;
  status:
    | "active"
    | "scheduled"
    | "suspended"
    | "expired"
    | "revoked"
    | "unavailable";
  reason: string;
  matchedGrantIds: string[];
  limits: {
    userLimit: number | null;
    branchLimit: number | null;
    customerLimit: number | null;
    usageLimits: Record<string, number>;
  };
}

function timestamp(value: Date | string | null): number | null {
  if (value === null) return null;
  const result = value instanceof Date ? value.getTime() : Date.parse(value);
  return Number.isFinite(result) ? result : null;
}

export function getGrantEffectiveStatus(
  grant: Pick<EntitlementGrantSnapshot, "status" | "startsAt" | "expiresAt">,
  now = new Date(),
): EntitlementDecision["status"] {
  if (grant.status === "revoked") return "revoked";
  if (grant.status === "suspended") return "suspended";
  if (grant.status === "expired") return "expired";
  const startsAt = timestamp(grant.startsAt);
  const expiresAt = timestamp(grant.expiresAt);
  if (startsAt === null || (grant.expiresAt !== null && expiresAt === null)) {
    return "unavailable";
  }
  if (startsAt > now.getTime()) return "scheduled";
  if (expiresAt !== null && expiresAt <= now.getTime()) return "expired";
  if (grant.status !== "active" && grant.status !== "scheduled") {
    return "unavailable";
  }
  return "active";
}

function emptyLimits(): EntitlementDecision["limits"] {
  return {
    userLimit: null,
    branchLimit: null,
    customerLimit: null,
    usageLimits: {},
  };
}

function minLimit(current: number | null, incoming: number | null): number | null {
  if (current === null) return incoming;
  if (incoming === null) return current;
  return Math.min(current, incoming);
}

function mergeLimits(
  grants: EntitlementGrantSnapshot[],
  plansById: Map<string, EntitlementPlanSnapshot>,
): EntitlementDecision["limits"] {
  const result = emptyLimits();
  for (const grant of grants) {
    if (!grant.planVersionId) continue;
    const plan = plansById.get(grant.planVersionId);
    if (!plan) continue;
    result.userLimit = minLimit(result.userLimit, plan.userLimit);
    result.branchLimit = minLimit(result.branchLimit, plan.branchLimit);
    result.customerLimit = minLimit(result.customerLimit, plan.customerLimit);
    for (const [key, value] of Object.entries(plan.usageLimits)) {
      result.usageLimits[key] =
        result.usageLimits[key] === undefined
          ? value
          : Math.min(result.usageLimits[key], value);
    }
  }
  return result;
}

export function resolveEntitlement(
  input: EntitlementResolutionInput,
): EntitlementDecision {
  const {
    scope,
    productId,
    moduleId = null,
    submoduleId = null,
    grants,
    plans,
    products,
    modules,
    submodules,
    now = new Date(),
  } = input;
  const denied = (
    status: EntitlementDecision["status"],
    reason: string,
  ): EntitlementDecision => ({
    allowed: false,
    status,
    reason,
    matchedGrantIds: [],
    limits: emptyLimits(),
  });

  if (scope.status !== "active") {
    return denied("suspended", "account_not_active");
  }
  const product = products.find((item) => item.id === productId);
  if (!product) return denied("unavailable", "product_not_found");
  if (product.status !== "registered") {
    return denied("unavailable", "product_not_available");
  }

  const planById = new Map(plans.map((plan) => [plan.id, plan]));
  const partnerId = scope.type === "customer" ? scope.partnerId ?? null : null;
  const scopeGrants = grants.filter((grant) =>
    scope.type === "partner"
      ? grant.partnerId === scope.id
      : grant.customerId === scope.id,
  );
  const partnerGrants = partnerId
    ? grants.filter((grant) => grant.partnerId === partnerId)
    : [];

  const eligibleForPlan = (grant: EntitlementGrantSnapshot): boolean => {
    if (!grant.planVersionId) return grant.source !== "plan";
    const plan = planById.get(grant.planVersionId);
    if (!plan || plan.status === "draft") return false;
    // Eligibility is checked when the immutable version is granted. Rechecking
    // a mutable tier/type here could silently remove previously granted access.
    return true;
  };

  const usable = (grant: EntitlementGrantSnapshot): boolean => {
    if (grant.productId !== productId) return false;
    if (getGrantEffectiveStatus(grant, now) !== "active") return false;
    if (!eligibleForPlan(grant)) return false;
    if (
      grant.source === "partner" &&
      scope.type === "customer" &&
      (!partnerId ||
        scope.partnerStatus !== "active" ||
        grant.grantingPartnerId !== partnerId ||
        !partnerGrants.some(
          (partnerGrant) =>
            partnerGrant.productId === grant.productId &&
            partnerGrant.moduleId === grant.moduleId &&
            (partnerGrant.submoduleId === grant.submoduleId ||
              partnerGrant.submoduleId === null) &&
            getGrantEffectiveStatus(partnerGrant, now) === "active",
        ))
    ) {
      return false;
    }
    return true;
  };

  const activeDirect = scopeGrants.filter(usable);
  const matching = (candidateModuleId: string | null, candidateSubmoduleId: string | null) =>
    activeDirect.filter(
      (grant) =>
        grant.moduleId === candidateModuleId &&
        grant.submoduleId === candidateSubmoduleId,
    );

  const moduleById = new Map(modules.map((item) => [item.id, item]));
  const submoduleById = new Map(submodules.map((item) => [item.id, item]));
  const visiting = new Set<string>();
  const visitingSubmodules = new Set<string>();

  const hasModule = (requestedModuleId: string): boolean => {
    if (visiting.has(requestedModuleId)) return false;
    const module = moduleById.get(requestedModuleId);
    if (
      !module ||
      module.status !== "registered" ||
      !module.productIds.includes(productId)
    ) {
      return false;
    }
    visiting.add(requestedModuleId);
    const dependenciesSatisfied = module.dependencies.every((dependencyKey) => {
      const dependency = modules.find(
        (candidate) =>
          candidate.key === dependencyKey &&
          candidate.productIds.includes(productId),
      );
      return !!dependency && hasModule(dependency.id);
    });
    visiting.delete(requestedModuleId);
    return (
      dependenciesSatisfied &&
      (matching(requestedModuleId, null).length > 0 ||
        matching(null, null).length > 0)
    );
  };

  const hasSubmodule = (requestedSubmoduleId: string): boolean => {
    if (visitingSubmodules.has(requestedSubmoduleId)) return false;
    const submodule = submoduleById.get(requestedSubmoduleId);
    if (!submodule || submodule.status !== "registered") return false;
    const parentModule = moduleById.get(submodule.moduleId);
    if (
      !parentModule ||
      parentModule.status !== "registered" ||
      !parentModule.productIds.includes(productId) ||
      !parentModule.dependencies.every((dependencyKey) => {
        const dependency = modules.find(
          (candidate) =>
            candidate.key === dependencyKey &&
            candidate.productIds.includes(productId),
        );
        return !!dependency && hasModule(dependency.id);
      })
    ) {
      return false;
    }
    const moduleGrant = matching(submodule.moduleId, null);
    const submoduleGrant = matching(submodule.moduleId, submodule.id);
    if (
      moduleGrant.length === 0 &&
      submoduleGrant.length === 0 &&
      matching(null, null).length === 0
    ) return false;
    if (moduleGrant.length > 0) return true;
    visitingSubmodules.add(requestedSubmoduleId);
    const dependenciesSatisfied = submodule.dependencies.every((dependencyKey) => {
      const dependency = submodules.find(
        (candidate) =>
          candidate.moduleId === submodule.moduleId &&
          candidate.key === dependencyKey,
      );
      return !!dependency && hasSubmodule(dependency.id);
    });
    visitingSubmodules.delete(requestedSubmoduleId);
    return dependenciesSatisfied;
  };

  let matched: EntitlementGrantSnapshot[] = [];
  let reason = "no_active_grant";
  if (submoduleId) {
    const submodule = submoduleById.get(submoduleId);
    if (!submodule || submodule.moduleId !== moduleId) {
      return denied("unavailable", "submodule_not_found");
    }
    if (submodule.status !== "registered") {
      return denied("unavailable", "submodule_not_available");
    }
    const module = moduleId ? moduleById.get(moduleId) : undefined;
    if (!module || module.status !== "registered") {
      return denied("unavailable", "module_not_available");
    }
    const moduleGrant = matching(moduleId, null);
    const submoduleGrant = matching(moduleId, submoduleId);
    if (hasSubmodule(submoduleId)) {
      matched = [
        ...moduleGrant,
        ...submoduleGrant,
        ...matching(null, null),
      ];
    }
    else reason = "submodule_or_dependency_not_granted";
  } else if (moduleId) {
    const module = moduleById.get(moduleId);
    if (!module || module.status !== "registered") {
      return denied("unavailable", "module_not_available");
    }
    if (hasModule(moduleId)) {
      matched = [...matching(moduleId, null), ...matching(null, null)];
    }
    else reason = "module_or_dependency_not_granted";
  } else {
    matched = activeDirect.filter(
      (grant) => grant.productId === productId,
    );
    if (matched.length === 0) {
      reason = "product_not_granted";
    }
  }

  if (matched.length > 0) {
    return {
      allowed: true,
      status: "active",
      reason: "entitlement_active",
      matchedGrantIds: [...new Set(matched.map((grant) => grant.id))],
      limits: mergeLimits(matched, planById),
    };
  }

  const matchingScope = scopeGrants.filter(
    (grant) =>
      grant.productId === productId &&
      (moduleId === null || grant.moduleId === moduleId) &&
      (submoduleId === null || grant.submoduleId === submoduleId),
  );
  const effectiveStatuses = matchingScope.map((grant) =>
    getGrantEffectiveStatus(grant, now),
  );
  const deniedStatus = effectiveStatuses.includes("suspended")
    ? "suspended"
    : effectiveStatuses.includes("scheduled")
      ? "scheduled"
      : effectiveStatuses.includes("expired")
        ? "expired"
        : effectiveStatuses.includes("revoked")
          ? "revoked"
          : "unavailable";
  return denied(deniedStatus, reason);
}

export function transitionEntitlementStatus(
  current: { status: string; version: number },
  requested: "active" | "suspended" | "revoked",
  expectedVersion: number,
): { status: "active" | "suspended" | "revoked"; version: number } {
  if (current.version !== expectedVersion) {
    throw new Error("stale_entitlement_version");
  }
  if (current.status === "revoked" || current.status === "expired") {
    throw new Error("terminal_entitlement_state");
  }
  if (
    requested === "active" &&
    current.status !== "suspended" &&
    current.status !== "scheduled"
  ) {
    throw new Error("invalid_entitlement_transition");
  }
  if (requested === "revoked" && current.status === "revoked") {
    throw new Error("invalid_entitlement_transition");
  }
  if (requested === "suspended" && current.status !== "active") {
    throw new Error("invalid_entitlement_transition");
  }
  return { status: requested, version: current.version + 1 };
}
