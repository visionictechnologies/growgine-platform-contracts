export type OnboardingTaskState = {
  status: string;
  required: boolean;
};

export function selectionScopeKey(
  productId: string,
  moduleId?: string | null,
  submoduleId?: string | null,
): string {
  if (submoduleId) return `submodule:${productId}:${moduleId}:${submoduleId}`;
  if (moduleId) return `module:${productId}:${moduleId}`;
  return `product:${productId}`;
}

export function intersectPartnerCatalogScopes(
  partnerScopes: string[][],
): Set<string> {
  if (!partnerScopes.length) return new Set();
  const [first, ...rest] = partnerScopes;
  const effective = new Set(first);
  for (const scope of rest) {
    const allowed = new Set(scope);
    for (const item of effective) {
      if (!allowed.has(item)) effective.delete(item);
    }
  }
  return effective;
}

export function onboardingProgress(tasks: OnboardingTaskState[]): number {
  const required = tasks.filter((task) => task.required);
  if (!required.length) return 0;
  const completed = required.filter((task) => task.status === "completed").length;
  return Math.floor((completed / required.length) * 100);
}

export function customerCapacityWouldBeExceeded(
  existingCustomers: number,
  additionalCustomers: number,
  customerLimit: number,
): boolean {
  return existingCustomers + additionalCustomers > customerLimit;
}

export function isOperationallyActive(
  accountStatus: string,
  selectionStatuses: string[],
  tasks: OnboardingTaskState[],
): boolean {
  return (
    accountStatus === "active" &&
    selectionStatuses.length > 0 &&
    selectionStatuses.every((status) => status === "active") &&
    tasks.every((task) => !task.required || task.status === "completed")
  );
}

export function nextStatusForSelection(
  selectionCount: number,
): "pending_entitlement" | "pending_configuration" {
  return selectionCount > 0 ? "pending_entitlement" : "pending_configuration";
}

export type ProvisioningAction =
  | "approve"
  | "reject"
  | "retry"
  | "cancel"
  | "suspend"
  | "reactivate";

export function canPartnerTransition(
  status: string,
  action: ProvisioningAction,
  suspensionAuthority: string | null,
): boolean {
  if (action === "retry") return status === "failed";
  if (action === "cancel") {
    return !["provisioned", "cancelled", "rejected", "suspended"].includes(status);
  }
  if (action === "suspend") {
    return !["cancelled", "rejected", "suspended"].includes(status);
  }
  if (action === "reactivate") {
    return status === "suspended" && suspensionAuthority === "partner";
  }
  return false;
}

export function canAdminTransition(
  status: string,
  action: ProvisioningAction,
): boolean {
  if (action === "approve") {
    return ["submitted", "validating", "pending_entitlement", "pending_configuration"].includes(status);
  }
  if (action === "reject") {
    return !["provisioned", "cancelled", "rejected", "suspended"].includes(status);
  }
  if (action === "retry") return status === "failed";
  if (action === "cancel") {
    return !["provisioned", "cancelled", "rejected", "suspended"].includes(status);
  }
  if (action === "suspend") {
    return !["cancelled", "rejected", "suspended"].includes(status);
  }
  if (action === "reactivate") return status === "suspended";
  return false;
}
