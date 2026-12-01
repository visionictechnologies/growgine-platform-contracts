import {
  and,
  asc,
  eq,
  inArray,
  ne,
} from "drizzle-orm";
import { Router, type IRouter } from "express";
import {
  controlTowerAuditEvents,
  controlTowerModules,
  controlTowerProductModules,
  controlTowerProducts,
  controlTowerSubmodules,
  db,
} from "@workspace/db";
import {
  CreateControlTowerModuleBody,
  CreateControlTowerModuleResponse,
  CreateControlTowerSubmoduleBody,
  CreateControlTowerSubmoduleResponse,
  CreateControlTowerProductBody,
  CreateControlTowerProductResponse,
  ListControlTowerModulesResponse,
  ListControlTowerProductsResponse,
  ListControlTowerSubmodulesQueryParams,
  ListControlTowerSubmodulesResponse,
  UpdateControlTowerModuleBody,
  UpdateControlTowerModuleParams,
  UpdateControlTowerModuleResponse,
  UpdateControlTowerSubmoduleBody,
  UpdateControlTowerSubmoduleParams,
  UpdateControlTowerSubmoduleResponse,
  UpdateControlTowerProductBody,
  UpdateControlTowerProductParams,
  UpdateControlTowerProductResponse,
} from "@workspace/api-zod";
import {
  controlTowerActorFromResponse,
  createControlTowerAuditEvent,
  requireControlTowerPermission,
} from "../../lib/control-tower";

const router: IRouter = Router();

function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "23505"
  );
}

function isHttpsUrl(value: string | null | undefined): boolean {
  if (!value) return true;
  try {
    return new URL(value).protocol === "https:";
  } catch {
    return false;
  }
}

function serializeProduct(
  product: typeof controlTowerProducts.$inferSelect,
  moduleIds: string[],
) {
  return {
    ...product,
    moduleIds,
    createdAt: product.createdAt.toISOString(),
    updatedAt: product.updatedAt.toISOString(),
  };
}

function serializeModule(
  module: typeof controlTowerModules.$inferSelect,
  productIds: string[],
) {
  return {
    ...module,
    productIds,
    createdAt: module.createdAt.toISOString(),
    updatedAt: module.updatedAt.toISOString(),
  };
}

async function productModuleIds(productId: string): Promise<string[]> {
  const links = await db
    .select({ moduleId: controlTowerProductModules.moduleId })
    .from(controlTowerProductModules)
    .where(eq(controlTowerProductModules.productId, productId));
  return links.map((link) => link.moduleId);
}

async function moduleProductIds(moduleId: string): Promise<string[]> {
  const links = await db
    .select({ productId: controlTowerProductModules.productId })
    .from(controlTowerProductModules)
    .where(eq(controlTowerProductModules.moduleId, moduleId));
  return links.map((link) => link.productId);
}

async function productIdsExist(
  tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
  productIds: string[],
): Promise<boolean> {
  if (productIds.length === 0) return true;
  const products = await tx
    .select({ id: controlTowerProducts.id })
    .from(controlTowerProducts)
    .where(inArray(controlTowerProducts.id, productIds));
  return products.length === new Set(productIds).size;
}

async function dependenciesAreValid(
  tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
  moduleKey: string,
  dependencies: string[],
): Promise<boolean> {
  const rows = await tx
    .select({
      key: controlTowerModules.key,
      dependencies: controlTowerModules.dependencies,
    })
    .from(controlTowerModules);
  const graph = new Map(rows.map((row) => [row.key, row.dependencies]));
  graph.set(moduleKey, dependencies);
  if (dependencies.some((dependency) => !graph.has(dependency))) return false;

  const visiting = new Set<string>();
  const visited = new Set<string>();
  const hasCycle = (key: string): boolean => {
    if (visiting.has(key)) return true;
    if (visited.has(key)) return false;
    visiting.add(key);
    for (const dependency of graph.get(key) ?? []) {
      if (graph.has(dependency) && hasCycle(dependency)) return true;
    }
    visiting.delete(key);
    visited.add(key);
    return false;
  };
  return ![...graph.keys()].some(hasCycle);
}

async function submoduleDependenciesAreValid(
  tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
  moduleId: string,
  submoduleKey: string,
  dependencies: string[],
): Promise<boolean> {
  const rows = await tx
    .select({
      key: controlTowerSubmodules.key,
      dependencies: controlTowerSubmodules.dependencies,
    })
    .from(controlTowerSubmodules)
    .where(eq(controlTowerSubmodules.moduleId, moduleId));
  const graph = new Map(rows.map((row) => [row.key, row.dependencies]));
  graph.set(submoduleKey, dependencies);
  if (dependencies.some((dependency) => !graph.has(dependency))) return false;

  const visiting = new Set<string>();
  const visited = new Set<string>();
  const hasCycle = (key: string): boolean => {
    if (visiting.has(key)) return true;
    if (visited.has(key)) return false;
    visiting.add(key);
    for (const dependency of graph.get(key) ?? []) {
      if (hasCycle(dependency)) return true;
    }
    visiting.delete(key);
    visited.add(key);
    return false;
  };
  return ![...graph.keys()].some(hasCycle);
}

function serializeSubmodule(
  submodule: typeof controlTowerSubmodules.$inferSelect,
) {
  return {
    ...submodule,
    createdAt: submodule.createdAt.toISOString(),
    updatedAt: submodule.updatedAt.toISOString(),
  };
}

router.get(
  "/control-tower/products",
  requireControlTowerPermission("registry:read"),
  async (_req, res): Promise<void> => {
    const products = await db
      .select()
      .from(controlTowerProducts)
      .orderBy(asc(controlTowerProducts.name));
    const links = await db
      .select({
        productId: controlTowerProductModules.productId,
        moduleId: controlTowerProductModules.moduleId,
      })
      .from(controlTowerProductModules);
    const idsByProduct = new Map<string, string[]>();
    for (const link of links) {
      const current = idsByProduct.get(link.productId) ?? [];
      current.push(link.moduleId);
      idsByProduct.set(link.productId, current);
    }
    res.json(
      ListControlTowerProductsResponse.parse(
        products.map((product) =>
          serializeProduct(product, idsByProduct.get(product.id) ?? []),
        ),
      ),
    );
  },
);

router.post(
  "/control-tower/products",
  requireControlTowerPermission("registry:manage"),
  async (req, res): Promise<void> => {
    const parsed = CreateControlTowerProductBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }
    if (!isHttpsUrl(parsed.data.sourceUrl)) {
      res.status(400).json({ error: "Product source links must use HTTPS." });
      return;
    }
    const actor = controlTowerActorFromResponse(res);
    try {
      const product = await db.transaction(async (tx) => {
        const [created] = await tx
          .insert(controlTowerProducts)
          .values(parsed.data)
          .returning();
        await tx.insert(controlTowerAuditEvents).values(
          createControlTowerAuditEvent(
            actor,
            "product.created",
            "product",
            created.id,
            `Registered ${created.name}.`,
          ),
        );
        return created;
      });
      res
        .status(201)
        .json(
          CreateControlTowerProductResponse.parse(serializeProduct(product, [])),
        );
    } catch (error) {
      if (isUniqueViolation(error)) {
        res.status(409).json({ error: "A product with this key already exists." });
        return;
      }
      throw error;
    }
  },
);

router.patch(
  "/control-tower/products/:id",
  requireControlTowerPermission("registry:manage"),
  async (req, res): Promise<void> => {
    const params = UpdateControlTowerProductParams.safeParse(req.params);
    const parsed = UpdateControlTowerProductBody.safeParse(req.body);
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }
    if (!isHttpsUrl(parsed.data.sourceUrl)) {
      res.status(400).json({ error: "Product source links must use HTTPS." });
      return;
    }
    const actor = controlTowerActorFromResponse(res);
    const [current] = await db
      .select()
      .from(controlTowerProducts)
      .where(eq(controlTowerProducts.id, params.data.id))
      .limit(1);
    if (!current) {
      res.status(404).json({ error: "Product not found." });
      return;
    }
    const product = await db.transaction(async (tx) => {
      const [updated] = await tx
        .update(controlTowerProducts)
        .set(parsed.data)
        .where(eq(controlTowerProducts.id, current.id))
        .returning();
      await tx.insert(controlTowerAuditEvents).values(
        createControlTowerAuditEvent(
          actor,
          "product.updated",
          "product",
          updated.id,
          `Updated ${updated.name}.`,
        ),
      );
      return updated;
    });
    res.json(
      UpdateControlTowerProductResponse.parse(
        serializeProduct(product, await productModuleIds(product.id)),
      ),
    );
  },
);

router.get(
  "/control-tower/modules",
  requireControlTowerPermission("registry:read"),
  async (_req, res): Promise<void> => {
    const modules = await db
      .select()
      .from(controlTowerModules)
      .orderBy(asc(controlTowerModules.name));
    const links = await db
      .select({
        moduleId: controlTowerProductModules.moduleId,
        productId: controlTowerProductModules.productId,
      })
      .from(controlTowerProductModules);
    const idsByModule = new Map<string, string[]>();
    for (const link of links) {
      const current = idsByModule.get(link.moduleId) ?? [];
      current.push(link.productId);
      idsByModule.set(link.moduleId, current);
    }
    res.json(
      ListControlTowerModulesResponse.parse(
        modules.map((module) =>
          serializeModule(module, idsByModule.get(module.id) ?? []),
        ),
      ),
    );
  },
);

router.post(
  "/control-tower/modules",
  requireControlTowerPermission("registry:manage"),
  async (req, res): Promise<void> => {
    const parsed = CreateControlTowerModuleBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }
    const actor = controlTowerActorFromResponse(res);
    try {
      const module = await db.transaction(async (tx) => {
        if (!(await productIdsExist(tx, parsed.data.productIds))) {
          throw new Error("Invalid product association.");
        }
        if (
          !(await dependenciesAreValid(
            tx,
            parsed.data.key,
            parsed.data.dependencies,
          ))
        ) {
          throw new Error("Module dependencies must exist and cannot form a cycle.");
        }
        const { productIds, ...moduleValues } = parsed.data;
        const [created] = await tx
          .insert(controlTowerModules)
          .values(moduleValues)
          .returning();
        if (productIds.length > 0) {
          await tx.insert(controlTowerProductModules).values(
            productIds.map((productId) => ({
              productId,
              moduleId: created.id,
            })),
          );
        }
        await tx.insert(controlTowerAuditEvents).values(
          createControlTowerAuditEvent(
            actor,
            "module.created",
            "module",
            created.id,
            `Registered ${created.name}.`,
          ),
        );
        return { module: created, productIds };
      });
      res
        .status(201)
        .json(
          CreateControlTowerModuleResponse.parse(
            serializeModule(module.module, module.productIds),
          ),
        );
    } catch (error) {
      if (isUniqueViolation(error)) {
        res.status(409).json({ error: "A module with this key already exists." });
        return;
      }
      if (
        error instanceof Error &&
        (error.message === "Invalid product association." ||
          error.message === "Module dependencies must exist and cannot form a cycle.")
      ) {
        res.status(400).json({ error: error.message });
        return;
      }
      throw error;
    }
  },
);

router.patch(
  "/control-tower/modules/:id",
  requireControlTowerPermission("registry:manage"),
  async (req, res): Promise<void> => {
    const params = UpdateControlTowerModuleParams.safeParse(req.params);
    const parsed = UpdateControlTowerModuleBody.safeParse(req.body);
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
      .from(controlTowerModules)
      .where(eq(controlTowerModules.id, params.data.id))
      .limit(1);
    if (!current) {
      res.status(404).json({ error: "Module not found." });
      return;
    }

    try {
      const module = await db.transaction(async (tx) => {
        if (
          parsed.data.productIds &&
          !(await productIdsExist(tx, parsed.data.productIds))
        ) {
          throw new Error("Invalid product association.");
        }
        const dependencies = parsed.data.dependencies ?? current.dependencies;
        if (
          !(await dependenciesAreValid(tx, current.key, dependencies))
        ) {
          throw new Error("Module dependencies must exist and cannot form a cycle.");
        }
        const { productIds, ...moduleValues } = parsed.data;
        const [updated] = await tx
          .update(controlTowerModules)
          .set(moduleValues)
          .where(eq(controlTowerModules.id, current.id))
          .returning();
        if (productIds) {
          await tx
            .delete(controlTowerProductModules)
            .where(eq(controlTowerProductModules.moduleId, current.id));
          if (productIds.length > 0) {
            await tx.insert(controlTowerProductModules).values(
              productIds.map((productId) => ({
                productId,
                moduleId: current.id,
              })),
            );
          }
        }
        await tx.insert(controlTowerAuditEvents).values(
          createControlTowerAuditEvent(
            actor,
            "module.updated",
            "module",
            updated.id,
            `Updated ${updated.name}.`,
          ),
        );
        const associatedProductIds =
          productIds ??
          (
            await tx
              .select({ productId: controlTowerProductModules.productId })
              .from(controlTowerProductModules)
              .where(eq(controlTowerProductModules.moduleId, updated.id))
          ).map((link) => link.productId);
        return { module: updated, productIds: associatedProductIds };
      });
      res.json(
        UpdateControlTowerModuleResponse.parse(
          serializeModule(module.module, module.productIds),
        ),
      );
    } catch (error) {
      if (
        error instanceof Error &&
        (error.message === "Invalid product association." ||
          error.message === "Module dependencies must exist and cannot form a cycle.")
      ) {
        res.status(400).json({ error: error.message });
        return;
      }
      throw error;
    }
  },
);

router.get(
  "/control-tower/submodules",
  requireControlTowerPermission("registry:read"),
  async (req, res): Promise<void> => {
    const parsed = ListControlTowerSubmodulesQueryParams.safeParse(req.query);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }
    const query = db
      .select()
      .from(controlTowerSubmodules)
      .orderBy(asc(controlTowerSubmodules.name));
    const submodules = parsed.data.moduleId
      ? await query.where(eq(controlTowerSubmodules.moduleId, parsed.data.moduleId))
      : await query;
    res.json(
      ListControlTowerSubmodulesResponse.parse(
        submodules.map(serializeSubmodule),
      ),
    );
  },
);

router.post(
  "/control-tower/submodules",
  requireControlTowerPermission("registry:manage"),
  async (req, res): Promise<void> => {
    const parsed = CreateControlTowerSubmoduleBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }
    const actor = controlTowerActorFromResponse(res);
    try {
      const submodule = await db.transaction(async (tx) => {
        const [module] = await tx
          .select({ id: controlTowerModules.id })
          .from(controlTowerModules)
          .where(eq(controlTowerModules.id, parsed.data.moduleId))
          .limit(1);
        if (!module) throw new Error("The selected module does not exist.");
        if (
          !(await submoduleDependenciesAreValid(
            tx,
            parsed.data.moduleId,
            parsed.data.key,
            parsed.data.dependencies,
          ))
        ) {
          throw new Error("Submodule dependencies must exist and cannot form a cycle.");
        }
        const [created] = await tx
          .insert(controlTowerSubmodules)
          .values(parsed.data)
          .returning();
        await tx.insert(controlTowerAuditEvents).values(
          createControlTowerAuditEvent(
            actor,
            "submodule.created",
            "submodule",
            created.id,
            `Registered ${created.name}.`,
          ),
        );
        return created;
      });
      res
        .status(201)
        .json(CreateControlTowerSubmoduleResponse.parse(serializeSubmodule(submodule)));
    } catch (error) {
      if (
        typeof error === "object" &&
        error !== null &&
        "code" in error &&
        error.code === "23505"
      ) {
        res.status(409).json({ error: "A submodule with this key already exists for the module." });
        return;
      }
      if (
        error instanceof Error &&
        (error.message === "The selected module does not exist." ||
          error.message === "Submodule dependencies must exist and cannot form a cycle.")
      ) {
        res.status(400).json({ error: error.message });
        return;
      }
      throw error;
    }
  },
);

router.patch(
  "/control-tower/submodules/:id",
  requireControlTowerPermission("registry:manage"),
  async (req, res): Promise<void> => {
    const params = UpdateControlTowerSubmoduleParams.safeParse(req.params);
    const parsed = UpdateControlTowerSubmoduleBody.safeParse(req.body);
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
      .from(controlTowerSubmodules)
      .where(eq(controlTowerSubmodules.id, params.data.id))
      .limit(1);
    if (!current) {
      res.status(404).json({ error: "Submodule not found." });
      return;
    }
    try {
      const submodule = await db.transaction(async (tx) => {
        const dependencies = parsed.data.dependencies ?? current.dependencies;
        if (
          !(await submoduleDependenciesAreValid(
            tx,
            current.moduleId,
            current.key,
            dependencies,
          ))
        ) {
          throw new Error("Submodule dependencies must exist and cannot form a cycle.");
        }
        const [updated] = await tx
          .update(controlTowerSubmodules)
          .set(parsed.data)
          .where(eq(controlTowerSubmodules.id, current.id))
          .returning();
        await tx.insert(controlTowerAuditEvents).values(
          createControlTowerAuditEvent(
            actor,
            "submodule.updated",
            "submodule",
            updated.id,
            `Updated ${updated.name}.`,
          ),
        );
        return updated;
      });
      res.json(
        UpdateControlTowerSubmoduleResponse.parse(serializeSubmodule(submodule)),
      );
    } catch (error) {
      if (error instanceof Error && error.message.includes("Submodule dependencies")) {
        res.status(400).json({ error: error.message });
        return;
      }
      throw error;
    }
  },
);

export default router;
