import assert from "node:assert/strict";
import test from "node:test";
import { controlTowerPermissionDenial } from "./control-tower";

test("partner-scoped identities cannot access global Control Tower endpoints", () => {
  const partnerActor = {
    partnerId: "partner-a",
    permissions: ["partner_portal:read", "partner_portal:manage"],
  };
  assert.equal(controlTowerPermissionDenial(partnerActor, "partner_portal:read"), null);
  assert.equal(controlTowerPermissionDenial(partnerActor, "customers:manage"), "scope");
  assert.equal(controlTowerPermissionDenial(partnerActor, "partners:manage"), "scope");
  assert.equal(controlTowerPermissionDenial(partnerActor, "entitlements:manage"), "scope");
});

test("unassigned non-admin identities cannot use partner portal permissions", () => {
  assert.equal(
    controlTowerPermissionDenial(
      { partnerId: null, permissions: ["partner_portal:read"] },
      "partner_portal:read",
    ),
    "scope",
  );
});

test("only the global wildcard role can enter the partner portal without a partner assignment", () => {
  assert.equal(
    controlTowerPermissionDenial(
      { partnerId: null, permissions: ["*"] },
      "partner_portal:manage",
    ),
    null,
  );
  assert.equal(
    controlTowerPermissionDenial(
      { partnerId: "partner-a", permissions: ["*"] },
      "customers:manage",
    ),
    "scope",
  );
});
