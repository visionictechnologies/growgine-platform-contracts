import assert from "node:assert/strict";
import test from "node:test";
import {
  hasReachedCustomerLimit,
  planVersionEligibleForScope,
  resolveEntitlement,
  transitionEntitlementStatus,
  type EntitlementGrantSnapshot,
  type EntitlementModuleSnapshot,
  type EntitlementPlanSnapshot,
  type EntitlementResolutionInput,
} from "./entitlements";

const now = new Date("2026-12-01T00:00:00.000Z");
const scope = {
  type: "customer" as const,
  id: "customer-1",
  status: "active",
  customerType: "standard",
  partnerId: null,
};
const product = { id: "product-1", status: "registered" };
const module: EntitlementModuleSnapshot = {
  id: "module-1",
  key: "crm",
  status: "registered",
  productIds: [product.id],
  dependencies: [],
};
const activeGrant: EntitlementGrantSnapshot = {
  id: "grant-1",
  customerId: scope.id,
  partnerId: null,
  grantingPartnerId: null,
  productId: product.id,
  moduleId: module.id,
  submoduleId: null,
  planVersionId: null,
  source: "super_admin",
  status: "active",
  startsAt: "2026-11-01T00:00:00.000Z",
  expiresAt: null,
};
const emptyPlan: EntitlementPlanSnapshot[] = [];
const baseInput = (
  overrides: Partial<EntitlementResolutionInput> = {},
): EntitlementResolutionInput => ({
  scope,
  productId: product.id,
  moduleId: module.id,
  grants: [activeGrant],
  plans: emptyPlan,
  products: [product],
  modules: [module],
  submodules: [],
  now,
  ...overrides,
});

test("an active explicit module grant allows access", () => {
  assert.equal(resolveEntitlement(baseInput()).allowed, true);
});

test("a full-product grant includes associated module access and dependencies", () => {
  const core: EntitlementModuleSnapshot = {
    id: "module-core",
    key: "core",
    status: "registered",
    productIds: [product.id],
    dependencies: [],
  };
  const dependent = { ...module, dependencies: ["core"] };
  const productGrant = { ...activeGrant, moduleId: null };
  const result = resolveEntitlement(
    baseInput({
      grants: [productGrant],
      modules: [core, dependent],
    }),
  );
  assert.equal(result.allowed, true);
});

test("unsubscribed modules are denied", () => {
  const result = resolveEntitlement(baseInput({ grants: [] }));
  assert.equal(result.allowed, false);
  assert.equal(result.reason, "module_or_dependency_not_granted");
});

test("expired grants are denied", () => {
  const grant = { ...activeGrant, expiresAt: "2026-11-30T23:59:59.000Z" };
  const result = resolveEntitlement(baseInput({ grants: [grant] }));
  assert.equal(result.allowed, false);
  assert.equal(result.status, "expired");
});

test("suspended accounts are denied regardless of grants", () => {
  const result = resolveEntitlement(
    baseInput({ scope: { ...scope, status: "suspended" } }),
  );
  assert.equal(result.allowed, false);
  assert.equal(result.reason, "account_not_active");
});

test("reactivating a suspended entitlement restores access", () => {
  const transitioned = transitionEntitlementStatus(
    { status: "suspended", version: 2 },
    "active",
    2,
  );
  assert.deepEqual(transitioned, { status: "active", version: 3 });
  const result = resolveEntitlement(
    baseInput({ grants: [{ ...activeGrant, status: transitioned.status }] }),
  );
  assert.equal(result.allowed, true);
});

test("missing module dependencies prevent activation", () => {
  const dependent: EntitlementModuleSnapshot = {
    ...module,
    dependencies: ["core"],
  };
  const result = resolveEntitlement(
    baseInput({ modules: [dependent] }),
  );
  assert.equal(result.allowed, false);
});

test("module dependencies require an active grant for every dependency", () => {
  const core: EntitlementModuleSnapshot = {
    id: "module-core",
    key: "core",
    status: "registered",
    productIds: [product.id],
    dependencies: [],
  };
  const dependent = {
    ...module,
    dependencies: ["core"],
  };
  const coreGrant = { ...activeGrant, id: "core-grant", moduleId: core.id };
  const missingDependency = resolveEntitlement(
    baseInput({ modules: [core, dependent] }),
  );
  const satisfied = resolveEntitlement(
    baseInput({ modules: [core, dependent], grants: [activeGrant, coreGrant] }),
  );
  assert.equal(missingDependency.allowed, false);
  assert.equal(satisfied.allowed, true);
});

test("a partner-sourced customer grant needs matching partner authority", () => {
  const partnerGrant: EntitlementGrantSnapshot = {
    ...activeGrant,
    id: "partner-cap",
    customerId: null,
    partnerId: "partner-1",
    source: "super_admin",
  };
  const delegatedGrant: EntitlementGrantSnapshot = {
    ...activeGrant,
    id: "partner-grant",
    source: "partner",
    grantingPartnerId: "partner-1",
  };
  const withAuthority = resolveEntitlement(
    baseInput({
      scope: {
        ...scope,
        partnerId: "partner-1",
        partnerStatus: "active",
      },
      grants: [partnerGrant, delegatedGrant],
    }),
  );
  const withoutAuthority = resolveEntitlement(
    baseInput({
      scope: {
        ...scope,
        partnerId: "partner-1",
        partnerStatus: "active",
      },
      grants: [delegatedGrant],
    }),
  );
  assert.equal(withAuthority.allowed, true);
  assert.equal(withoutAuthority.allowed, false);
});

test("future grants stay scheduled until their start time", () => {
  const grant = { ...activeGrant, startsAt: "2026-12-02T00:00:00.000Z" };
  const result = resolveEntitlement(baseInput({ grants: [grant] }));
  assert.equal(result.allowed, false);
  assert.equal(result.status, "scheduled");
});

test("a grant for another customer cannot cross tenant scope", () => {
  const otherCustomerGrant = { ...activeGrant, customerId: "customer-2" };
  const result = resolveEntitlement(
    baseInput({ grants: [otherCustomerGrant] }),
  );
  assert.equal(result.allowed, false);
});

test("approved plan grants return their versioned limits", () => {
  const grant = { ...activeGrant, source: "plan", planVersionId: "version-1" };
  const plan: EntitlementPlanSnapshot = {
    id: "version-1",
    status: "approved",
    userLimit: 12,
    branchLimit: 3,
    customerLimit: null,
    usageLimits: { messages: 1000 },
    allowedPartnerTiers: [],
    allowedCustomerTypes: [],
  };
  const result = resolveEntitlement(
    baseInput({ grants: [grant], plans: [plan] }),
  );
  assert.equal(result.allowed, true);
  assert.equal(result.limits.userLimit, 12);
  assert.equal(result.limits.usageLimits.messages, 1000);
});

test("plan eligibility is checked against partner tier and customer type when granted", () => {
  const eligibility = {
    allowedPartnerTiers: ["gold"],
    allowedCustomerTypes: ["enterprise"],
  };
  assert.equal(
    planVersionEligibleForScope(eligibility, {
      ...scope,
      partnerId: "partner-1",
      partnerTier: "gold",
      customerType: "enterprise",
    }),
    true,
  );
  assert.equal(
    planVersionEligibleForScope(eligibility, {
      ...scope,
      partnerId: "partner-1",
      partnerTier: "standard",
      customerType: "enterprise",
    }),
    false,
  );
  assert.equal(
    planVersionEligibleForScope(eligibility, {
      ...scope,
      partnerId: null,
      customerType: "enterprise",
    }),
    false,
  );
});

test("changing account tier after grant does not revoke a pinned plan grant", () => {
  const grant = { ...activeGrant, source: "plan", planVersionId: "version-1" };
  const plan: EntitlementPlanSnapshot = {
    id: "version-1",
    status: "approved",
    userLimit: null,
    branchLimit: null,
    customerLimit: null,
    usageLimits: {},
    allowedPartnerTiers: ["gold"],
    allowedCustomerTypes: ["enterprise"],
  };
  const result = resolveEntitlement(
    baseInput({ grants: [grant], plans: [plan] }),
  );
  assert.equal(result.allowed, true);
});

test("retiring a version does not revoke grants already pinned to it", () => {
  const grant = { ...activeGrant, source: "plan", planVersionId: "version-1" };
  const retiredPlan: EntitlementPlanSnapshot = {
    id: "version-1",
    status: "retired",
    userLimit: 5,
    branchLimit: null,
    customerLimit: null,
    usageLimits: {},
    allowedPartnerTiers: [],
    allowedCustomerTypes: [],
  };
  const result = resolveEntitlement(
    baseInput({ grants: [grant], plans: [retiredPlan] }),
  );
  assert.equal(result.allowed, true);
  assert.equal(result.limits.userLimit, 5);
});

test("a submodule-only grant does not grant sibling submodules", () => {
  const submodules = [
    { id: "sub-1", key: "contacts", moduleId: module.id, status: "registered", dependencies: [] },
    { id: "sub-2", key: "companies", moduleId: module.id, status: "registered", dependencies: [] },
  ];
  const grant = { ...activeGrant, id: "sub-grant", submoduleId: "sub-1" };
  const selected = resolveEntitlement(
    baseInput({
      grants: [grant],
      submodules,
      submoduleId: "sub-1",
    }),
  );
  const sibling = resolveEntitlement(
    baseInput({
      grants: [grant],
      submodules,
      submoduleId: "sub-2",
    }),
  );
  assert.equal(selected.allowed, true);
  assert.equal(sibling.allowed, false);
});

test("submodule dependencies require their own active grants", () => {
  const submodules = [
    { id: "sub-core", key: "core", moduleId: module.id, status: "registered", dependencies: [] },
    { id: "sub-report", key: "report", moduleId: module.id, status: "registered", dependencies: ["core"] },
  ];
  const reportGrant = { ...activeGrant, id: "report-grant", submoduleId: "sub-report" };
  const coreGrant = { ...activeGrant, id: "core-grant", submoduleId: "sub-core" };
  assert.equal(
    resolveEntitlement(baseInput({ grants: [reportGrant], submodules, submoduleId: "sub-report" })).allowed,
    false,
  );
  assert.equal(
    resolveEntitlement(baseInput({ grants: [reportGrant, coreGrant], submodules, submoduleId: "sub-report" })).allowed,
    true,
  );
});

test("partner customer limit blocks only at the configured count", () => {
  assert.equal(hasReachedCustomerLimit(2, 3), false);
  assert.equal(hasReachedCustomerLimit(3, 3), true);
  assert.equal(hasReachedCustomerLimit(200, null), false);
});

test("draft plan versions never grant access", () => {
  const grant = { ...activeGrant, source: "plan", planVersionId: "version-1" };
  const plan = {
    id: "version-1",
    status: "draft",
    userLimit: null,
    branchLimit: null,
    customerLimit: null,
    usageLimits: {},
    allowedPartnerTiers: [],
    allowedCustomerTypes: [],
  };
  const result = resolveEntitlement(
    baseInput({ grants: [grant], plans: [plan] }),
  );
  assert.equal(result.allowed, false);
});

test("stale concurrent transitions are rejected", () => {
  assert.throws(
    () =>
      transitionEntitlementStatus(
        { status: "active", version: 3 },
        "suspended",
        2,
      ),
    /stale_entitlement_version/,
  );
});

test("revocation is terminal and never deletes history", () => {
  assert.throws(
    () =>
      transitionEntitlementStatus(
        { status: "revoked", version: 2 },
        "active",
        2,
      ),
    /terminal_entitlement_state/,
  );
});
