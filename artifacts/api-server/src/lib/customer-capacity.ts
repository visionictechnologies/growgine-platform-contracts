import { and, asc, count, eq, inArray, ne } from "drizzle-orm";
import {
  controlTowerCustomers,
  controlTowerEntitlementGrants,
  controlTowerPartners,
  controlTowerPlanVersions,
  db,
} from "@workspace/db";
import { getPartnerAncestorIds, getPartnerScopeIds } from "./control-tower";
import { getGrantEffectiveStatus } from "./entitlements";
import { customerCapacityWouldBeExceeded } from "./partner-onboarding";

type CapacityOptions = {
  excludeCustomerId?: string;
  sourcePartnerId?: string | null;
  additionalCustomers?: number;
};

export async function assertPartnerCustomerCapacity(
  tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
  partnerId: string,
  options: CapacityOptions = {},
): Promise<void> {
  const lineage = [...(await getPartnerAncestorIds(tx, partnerId)), partnerId];
  const lockedPartners = await tx
    .select({ id: controlTowerPartners.id, status: controlTowerPartners.status })
    .from(controlTowerPartners)
    .where(inArray(controlTowerPartners.id, lineage))
    .orderBy(asc(controlTowerPartners.id))
    .for("update");
  if (lockedPartners.length !== lineage.length) {
    throw new Error("The selected partner does not exist.");
  }
  if (lockedPartners.some((partner) => partner.status !== "active")) {
    throw new Error(
      "A suspended partner or parent partner cannot receive new customer accounts.",
    );
  }
  const grants = await tx
    .select()
    .from(controlTowerEntitlementGrants)
    .where(inArray(controlTowerEntitlementGrants.partnerId, lineage));
  const activeGrants = grants.filter(
    (grant) => grant.planVersionId && getGrantEffectiveStatus(grant) === "active",
  );
  const versionIds = [
    ...new Set(
      activeGrants
        .map((grant) => grant.planVersionId)
        .filter((id): id is string => !!id),
    ),
  ];
  const versions = versionIds.length
    ? await tx
        .select({
          id: controlTowerPlanVersions.id,
          customerLimit: controlTowerPlanVersions.customerLimit,
          status: controlTowerPlanVersions.status,
        })
        .from(controlTowerPlanVersions)
        .where(inArray(controlTowerPlanVersions.id, versionIds))
    : [];
  const versionById = new Map(versions.map((version) => [version.id, version]));
  const limitByPartner = new Map<string, number>();
  for (const grant of activeGrants) {
    const version = versionById.get(grant.planVersionId!);
    if (version?.status === "draft" || version?.customerLimit === null) continue;
    const current = limitByPartner.get(grant.partnerId!);
    limitByPartner.set(
      grant.partnerId!,
      current === undefined
        ? version!.customerLimit!
        : Math.min(current, version!.customerLimit!),
    );
  }
  for (const [scopePartnerId, capacity] of limitByPartner) {
    const scope = await getPartnerScopeIds(tx, scopePartnerId);
    const filters = [inArray(controlTowerCustomers.partnerId, scope)];
    if (options.excludeCustomerId) {
      filters.push(ne(controlTowerCustomers.id, options.excludeCustomerId));
    }
    const [existing] = await tx
      .select({ total: count() })
      .from(controlTowerCustomers)
      .where(and(...filters));
    const alreadyWithinScope =
      Boolean(options.sourcePartnerId) && scope.includes(options.sourcePartnerId!);
    const addition =
      options.additionalCustomers ??
      (options.excludeCustomerId && alreadyWithinScope ? 0 : 1);
    if (
      customerCapacityWouldBeExceeded(
        Number(existing?.total ?? 0),
        addition,
        capacity,
      )
    ) {
      throw new Error(
        `The partner hierarchy has reached its plan limit of ${capacity} customers.`,
      );
    }
  }
}
