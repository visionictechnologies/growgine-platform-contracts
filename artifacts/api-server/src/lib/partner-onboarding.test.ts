import assert from "node:assert/strict";
import test from "node:test";
import {
  canAdminTransition,
  canPartnerTransition,
  customerCapacityWouldBeExceeded,
  intersectPartnerCatalogScopes,
  isOperationallyActive,
  nextStatusForSelection,
  onboardingProgress,
  selectionScopeKey,
} from "./partner-onboarding";

test("partner catalog scopes only expose the intersection of every ancestor", () => {
  assert.deepEqual(
    [...intersectPartnerCatalogScopes([
      ["product:p1", "module:p1:m1", "module:p1:m2"],
      ["product:p1", "module:p1:m1"],
    ])].sort(),
    ["module:p1:m1", "product:p1"],
  );
  assert.deepEqual([...intersectPartnerCatalogScopes([])], []);
  assert.deepEqual(
    [...intersectPartnerCatalogScopes([["module:p1:m1"], []])],
    [],
  );
});

test("customer capacity accounts for creation, same-network moves, and hierarchy transfers", () => {
  assert.equal(customerCapacityWouldBeExceeded(99, 1, 100), false);
  assert.equal(customerCapacityWouldBeExceeded(100, 1, 100), true);
  assert.equal(customerCapacityWouldBeExceeded(99, 0, 100), false);
  assert.equal(customerCapacityWouldBeExceeded(100, 0, 100), false);
  assert.equal(customerCapacityWouldBeExceeded(101, 0, 100), true);
});

test("selection keys keep product, module, and submodule scopes distinct", () => {
  assert.equal(selectionScopeKey("p1"), "product:p1");
  assert.equal(selectionScopeKey("p1", "m1"), "module:p1:m1");
  assert.equal(
    selectionScopeKey("p1", "m1", "s1"),
    "submodule:p1:m1:s1",
  );
});

test("progress counts required tasks and stays bounded", () => {
  assert.equal(
    onboardingProgress([
      { status: "completed", required: true },
      { status: "pending", required: true },
      { status: "skipped", required: false },
    ]),
    50,
  );
  assert.equal(onboardingProgress([{ status: "skipped", required: false }]), 0);
});

test("operational state requires active customer, selections, and all required tasks", () => {
  const tasks = [
    { status: "completed", required: true },
    { status: "pending", required: false },
  ];
  assert.equal(isOperationallyActive("active", ["active"], tasks), true);
  assert.equal(isOperationallyActive("inactive", ["active"], tasks), false);
  assert.equal(isOperationallyActive("active", ["pending_entitlement"], tasks), false);
  assert.equal(isOperationallyActive("active", [], tasks), false);
  assert.equal(
    isOperationallyActive("active", ["active"], [
      { status: "pending", required: true },
    ]),
    false,
  );
});

test("new selections start at entitlement review", () => {
  assert.equal(nextStatusForSelection(1), "pending_entitlement");
  assert.equal(nextStatusForSelection(0), "pending_configuration");
});

test("partner and admin lifecycle transitions fail closed", () => {
  assert.equal(canPartnerTransition("failed", "retry", null), true);
  assert.equal(canPartnerTransition("pending_entitlement", "retry", null), false);
  assert.equal(canPartnerTransition("suspended", "reactivate", "partner"), true);
  assert.equal(canPartnerTransition("suspended", "reactivate", "super_admin"), false);
  assert.equal(canAdminTransition("failed", "retry"), true);
  assert.equal(canAdminTransition("provisioned", "reject"), false);
  assert.equal(canAdminTransition("rejected", "cancel"), false);
});
