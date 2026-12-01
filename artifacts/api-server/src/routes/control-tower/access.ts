import { and, asc, eq } from "drizzle-orm";
import { Router, type IRouter } from "express";
import {
  controlTowerAuditEvents,
  controlTowerInvitations,
  controlTowerMemberships,
  controlTowerRoles,
  db,
} from "@workspace/db";
import {
  CreateControlTowerInvitationBody,
  CreateControlTowerInvitationResponse,
  CreateControlTowerRoleBody,
  CreateControlTowerRoleResponse,
  GetControlTowerSessionResponse,
  ListControlTowerInvitationsResponse,
  ListControlTowerMembersResponse,
  ListControlTowerRolesResponse,
  UpdateControlTowerInvitationBody,
  UpdateControlTowerInvitationParams,
  UpdateControlTowerInvitationResponse,
  UpdateControlTowerMemberBody,
  UpdateControlTowerMemberParams,
  UpdateControlTowerMemberResponse,
  UpdateControlTowerRoleBody,
  UpdateControlTowerRoleParams,
  UpdateControlTowerRoleResponse,
} from "@workspace/api-zod";
import {
  controlTowerActorFromResponse,
  createControlTowerAuditEvent,
  getVerifiedControlTowerIdentity,
  requireControlTowerPermission,
  resolveControlTowerActor,
} from "../../lib/control-tower";

const router: IRouter = Router();

const knownPermissions = new Set([
  "registry:read",
  "registry:manage",
  "partners:manage",
  "customers:manage",
  "access:manage",
  "audit:read",
  "plans:read",
  "plans:manage",
  "plans:approve",
  "entitlements:read",
  "entitlements:manage",
]);

function isValidRolePermissions(permissions: string[]): boolean {
  return permissions.every(
    (permission) => permission !== "*" && knownPermissions.has(permission),
  );
}

function serializeRole(role: typeof controlTowerRoles.$inferSelect) {
  return {
    ...role,
    createdAt: role.createdAt.toISOString(),
    updatedAt: role.updatedAt.toISOString(),
  };
}

function serializeInvitation(
  invitation: typeof controlTowerInvitations.$inferSelect,
) {
  return {
    id: invitation.id,
    email: invitation.email,
    roleKey: invitation.roleKey,
    status: invitation.status,
    invitedByEmail: invitation.invitedByEmail,
    createdAt: invitation.createdAt.toISOString(),
    acceptedAt: invitation.acceptedAt?.toISOString() ?? null,
  };
}

router.get("/control-tower/session", async (req, res): Promise<void> => {
  const identity = await getVerifiedControlTowerIdentity(req);
  if (!identity) {
    res.status(401).json({ error: "A verified signed-in account is required." });
    return;
  }
  const actor = await resolveControlTowerActor(identity);
  res.json(
    GetControlTowerSessionResponse.parse({
      userId: identity.userId,
      email: identity.email,
      displayName: identity.displayName,
      authorized: actor !== null,
      roleKey: actor?.roleKey ?? null,
      roleName: actor?.roleName ?? null,
      permissions: actor?.permissions ?? [],
    }),
  );
});

router.get(
  "/control-tower/roles",
  requireControlTowerPermission("access:manage"),
  async (_req, res): Promise<void> => {
    const roles = await db
      .select()
      .from(controlTowerRoles)
      .orderBy(asc(controlTowerRoles.name));
    res.json(ListControlTowerRolesResponse.parse(roles.map(serializeRole)));
  },
);

router.post(
  "/control-tower/roles",
  requireControlTowerPermission("access:manage"),
  async (req, res): Promise<void> => {
    const parsed = CreateControlTowerRoleBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }
    if (
      parsed.data.key === "super_admin" ||
      !isValidRolePermissions(parsed.data.permissions)
    ) {
      res.status(400).json({ error: "Role key or permissions are not allowed." });
      return;
    }
    const actor = controlTowerActorFromResponse(res);
    try {
      const [role] = await db.transaction(async (tx) => {
        const [created] = await tx
          .insert(controlTowerRoles)
          .values({
            ...parsed.data,
            isSystem: false,
          })
          .returning();
        await tx.insert(controlTowerAuditEvents).values(
          createControlTowerAuditEvent(
            actor,
            "role.created",
            "role",
            created.key,
            `Created the ${created.name} role.`,
          ),
        );
        return [created];
      });
      res.status(201).json(CreateControlTowerRoleResponse.parse(serializeRole(role)));
    } catch (error) {
      if (
        typeof error === "object" &&
        error !== null &&
        "code" in error &&
        error.code === "23505"
      ) {
        res.status(409).json({ error: "A role with this key or name already exists." });
        return;
      }
      throw error;
    }
  },
);

router.patch(
  "/control-tower/roles/:key",
  requireControlTowerPermission("access:manage"),
  async (req, res): Promise<void> => {
    const params = UpdateControlTowerRoleParams.safeParse(req.params);
    const parsed = UpdateControlTowerRoleBody.safeParse(req.body);
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }
    if (params.data.key === "super_admin") {
      res.status(403).json({ error: "The system Super Admin role is protected." });
      return;
    }
    if (
      parsed.data.permissions &&
      !isValidRolePermissions(parsed.data.permissions)
    ) {
      res.status(400).json({ error: "One or more permissions are not supported." });
      return;
    }
    const actor = controlTowerActorFromResponse(res);
    const [current] = await db
      .select()
      .from(controlTowerRoles)
      .where(eq(controlTowerRoles.key, params.data.key))
      .limit(1);
    if (!current) {
      res.status(404).json({ error: "Role not found." });
      return;
    }
    const updated = await db.transaction(async (tx) => {
      const [role] = await tx
        .update(controlTowerRoles)
        .set(parsed.data)
        .where(eq(controlTowerRoles.key, params.data.key))
        .returning();
      await tx.insert(controlTowerAuditEvents).values(
        createControlTowerAuditEvent(
          actor,
          "role.updated",
          "role",
          role.key,
          `Updated permissions for the ${role.name} role.`,
        ),
      );
      return role;
    });
    res.json(UpdateControlTowerRoleResponse.parse(serializeRole(updated)));
  },
);

router.get(
  "/control-tower/members",
  requireControlTowerPermission("access:manage"),
  async (_req, res): Promise<void> => {
    const members = await db
      .select({
        id: controlTowerMemberships.id,
        userId: controlTowerMemberships.clerkUserId,
        email: controlTowerMemberships.email,
        displayName: controlTowerMemberships.displayName,
        roleKey: controlTowerRoles.key,
        roleName: controlTowerRoles.name,
        status: controlTowerMemberships.status,
        createdAt: controlTowerMemberships.createdAt,
        updatedAt: controlTowerMemberships.updatedAt,
      })
      .from(controlTowerMemberships)
      .innerJoin(
        controlTowerRoles,
        eq(controlTowerMemberships.roleKey, controlTowerRoles.key),
      )
      .orderBy(asc(controlTowerMemberships.email));
    res.json(
      ListControlTowerMembersResponse.parse(
        members.map((member) => ({
          ...member,
          createdAt: member.createdAt.toISOString(),
          updatedAt: member.updatedAt.toISOString(),
        })),
      ),
    );
  },
);

router.patch(
  "/control-tower/members/:id",
  requireControlTowerPermission("access:manage"),
  async (req, res): Promise<void> => {
    const params = UpdateControlTowerMemberParams.safeParse(req.params);
    const parsed = UpdateControlTowerMemberBody.safeParse(req.body);
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }
    const actor = controlTowerActorFromResponse(res);
    const [target] = await db
      .select()
      .from(controlTowerMemberships)
      .where(eq(controlTowerMemberships.id, params.data.id))
      .limit(1);
    if (!target) {
      res.status(404).json({ error: "Member not found." });
      return;
    }
    if (
      target.clerkUserId === actor.userId &&
      actor.roleKey === "super_admin" &&
      (parsed.data.roleKey !== undefined ||
        parsed.data.status === "suspended")
    ) {
      res.status(409).json({ error: "The current Super Admin cannot remove their own access." });
      return;
    }
    if (
      parsed.data.roleKey === "super_admin" &&
      actor.roleKey !== "super_admin"
    ) {
      res.status(403).json({ error: "Only a Super Admin can assign the Super Admin role." });
      return;
    }
    if (parsed.data.roleKey) {
      const [role] = await db
        .select({ key: controlTowerRoles.key })
        .from(controlTowerRoles)
        .where(eq(controlTowerRoles.key, parsed.data.roleKey))
        .limit(1);
      if (!role) {
        res.status(400).json({ error: "The selected role does not exist." });
        return;
      }
    }
    const updated = await db.transaction(async (tx) => {
      const [member] = await tx
        .update(controlTowerMemberships)
        .set(parsed.data)
        .where(eq(controlTowerMemberships.id, target.id))
        .returning();
      const [role] = await tx
        .select()
        .from(controlTowerRoles)
        .where(eq(controlTowerRoles.key, member.roleKey))
        .limit(1);
      await tx.insert(controlTowerAuditEvents).values(
        createControlTowerAuditEvent(
          actor,
          "member.updated",
          "member",
          member.id,
          `Updated access for ${member.email}.`,
          { roleKey: member.roleKey, status: member.status },
        ),
      );
      return { member, role };
    });
    res.json(
      UpdateControlTowerMemberResponse.parse({
        id: updated.member.id,
        userId: updated.member.clerkUserId,
        email: updated.member.email,
        displayName: updated.member.displayName,
        roleKey: updated.role.key,
        roleName: updated.role.name,
        status: updated.member.status,
        createdAt: updated.member.createdAt.toISOString(),
        updatedAt: updated.member.updatedAt.toISOString(),
      }),
    );
  },
);

router.get(
  "/control-tower/invitations",
  requireControlTowerPermission("access:manage"),
  async (_req, res): Promise<void> => {
    const invitations = await db
      .select()
      .from(controlTowerInvitations)
      .orderBy(asc(controlTowerInvitations.email));
    res.json(
      ListControlTowerInvitationsResponse.parse(
        invitations.map(serializeInvitation),
      ),
    );
  },
);

router.post(
  "/control-tower/invitations",
  requireControlTowerPermission("access:manage"),
  async (req, res): Promise<void> => {
    const parsed = CreateControlTowerInvitationBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }
    const actor = controlTowerActorFromResponse(res);
    const email = parsed.data.email.trim().toLowerCase();
    const configuredFirstAdmin = process.env.CONTROL_TOWER_FIRST_ADMIN_EMAIL
      ?.trim()
      .toLowerCase();
    if (email === configuredFirstAdmin) {
      res.status(409).json({ error: "The initial Super Admin is provisioned through verified sign-in." });
      return;
    }
    if (parsed.data.roleKey === "super_admin") {
      res.status(400).json({
        error: "Create the member account first, then assign Super Admin from the Members list.",
      });
      return;
    }
    const [role] = await db
      .select()
      .from(controlTowerRoles)
      .where(eq(controlTowerRoles.key, parsed.data.roleKey))
      .limit(1);
    if (!role) {
      res.status(400).json({ error: "The selected role does not exist." });
      return;
    }
    const [member] = await db
      .select()
      .from(controlTowerMemberships)
      .where(eq(controlTowerMemberships.email, email))
      .limit(1);
    if (member) {
      res.status(409).json({ error: "This email already has a Control Tower membership." });
      return;
    }
    const [existing] = await db
      .select()
      .from(controlTowerInvitations)
      .where(eq(controlTowerInvitations.email, email))
      .limit(1);
    if (existing?.status === "pending") {
      res.status(409).json({ error: "A pending invitation already exists for this email." });
      return;
    }

    const invitation = await db.transaction(async (tx) => {
      const [created] = existing
        ? await tx
            .update(controlTowerInvitations)
            .set({
              roleKey: role.key,
              status: "pending",
              invitedByUserId: actor.userId,
              invitedByEmail: actor.email,
              acceptedAt: null,
            })
            .where(eq(controlTowerInvitations.id, existing.id))
            .returning()
        : await tx
            .insert(controlTowerInvitations)
            .values({
              email,
              roleKey: role.key,
              invitedByUserId: actor.userId,
              invitedByEmail: actor.email,
            })
            .returning();
      await tx.insert(controlTowerAuditEvents).values(
        createControlTowerAuditEvent(
          actor,
          "invitation.created",
          "invitation",
          created.id,
          "Created an access invitation.",
          { roleKey: role.key },
        ),
      );
      return created;
    });
    res
      .status(201)
      .json(CreateControlTowerInvitationResponse.parse(serializeInvitation(invitation)));
  },
);

router.patch(
  "/control-tower/invitations/:id",
  requireControlTowerPermission("access:manage"),
  async (req, res): Promise<void> => {
    const params = UpdateControlTowerInvitationParams.safeParse(req.params);
    const parsed = UpdateControlTowerInvitationBody.safeParse(req.body);
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }
    const actor = controlTowerActorFromResponse(res);
    const [current] = await db
      .select()
      .from(controlTowerInvitations)
      .where(eq(controlTowerInvitations.id, params.data.id))
      .limit(1);
    if (!current) {
      res.status(404).json({ error: "Invitation not found." });
      return;
    }
    if (current.status !== "pending") {
      res.status(409).json({ error: "Only pending invitations can be revoked." });
      return;
    }
    const [updated] = await db.transaction(async (tx) => {
      const [invitation] = await tx
        .update(controlTowerInvitations)
        .set({ status: "revoked" })
        .where(
          and(
            eq(controlTowerInvitations.id, params.data.id),
            eq(controlTowerInvitations.status, "pending"),
          ),
        )
        .returning();
      await tx.insert(controlTowerAuditEvents).values(
        createControlTowerAuditEvent(
          actor,
          "invitation.revoked",
          "invitation",
          invitation.id,
          "Revoked an access invitation.",
        ),
      );
      return [invitation];
    });
    res.json(
      UpdateControlTowerInvitationResponse.parse(serializeInvitation(updated)),
    );
  },
);

export default router;
