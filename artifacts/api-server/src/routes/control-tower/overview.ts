import { count, desc, eq } from "drizzle-orm";
import { Router, type IRouter } from "express";
import {
  controlTowerAuditEvents,
  controlTowerCustomers,
  controlTowerInvitations,
  controlTowerMemberships,
  controlTowerModules,
  controlTowerPartners,
  controlTowerProducts,
  db,
} from "@workspace/db";
import {
  ListControlTowerActivityQueryParams,
  ListControlTowerActivityResponse,
  GetControlTowerOverviewResponse,
} from "@workspace/api-zod";
import {
  controlTowerActorFromResponse,
  requireControlTowerPermission,
} from "../../lib/control-tower";

const router: IRouter = Router();

function serializeActivity(row: typeof controlTowerAuditEvents.$inferSelect) {
  return {
    id: row.id,
    actorEmail: row.actorEmail,
    action: row.action,
    entityType: row.entityType,
    entityId: row.entityId,
    summary: row.summary,
    createdAt: row.createdAt.toISOString(),
  };
}

async function recentEvents(limit: number) {
  const rows = await db
    .select()
    .from(controlTowerAuditEvents)
    .orderBy(desc(controlTowerAuditEvents.createdAt))
    .limit(limit);
  return rows.map(serializeActivity);
}

router.get(
  "/control-tower/overview",
  requireControlTowerPermission("registry:read"),
  async (_req, res): Promise<void> => {
    const actor = controlTowerActorFromResponse(res);
    const canReadAudit =
      actor.permissions.includes("*") || actor.permissions.includes("audit:read");
    const [
      [productCount],
      [moduleCount],
      [partnerCount],
      [customerCount],
      [activeUserCount],
      [pendingInvitationCount],
      activity,
    ] = await Promise.all([
      db.select({ value: count() }).from(controlTowerProducts),
      db.select({ value: count() }).from(controlTowerModules),
      db.select({ value: count() }).from(controlTowerPartners),
      db.select({ value: count() }).from(controlTowerCustomers),
      db
        .select({ value: count() })
        .from(controlTowerMemberships)
        .where(eq(controlTowerMemberships.status, "active")),
      db
        .select({ value: count() })
        .from(controlTowerInvitations)
        .where(eq(controlTowerInvitations.status, "pending")),
      canReadAudit ? recentEvents(8) : Promise.resolve([]),
    ]);

    const summary = GetControlTowerOverviewResponse.parse({
      productCount: productCount.value,
      moduleCount: moduleCount.value,
      partnerCount: partnerCount.value,
      customerCount: customerCount.value,
      activeUserCount: activeUserCount.value,
      pendingInvitationCount: pendingInvitationCount.value,
      recentActivity: activity,
    });
    res.json(summary);
  },
);

router.get(
  "/control-tower/activity",
  requireControlTowerPermission("audit:read"),
  async (req, res): Promise<void> => {
    const parsed = ListControlTowerActivityQueryParams.safeParse(req.query);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }
    const events = await recentEvents(parsed.data.limit ?? 30);
    res.json(ListControlTowerActivityResponse.parse(events));
  },
);

export default router;
