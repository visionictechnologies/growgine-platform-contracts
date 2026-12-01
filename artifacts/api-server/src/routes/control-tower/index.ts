import { Router, type IRouter } from "express";
import accessRouter from "./access";
import accountsRouter from "./accounts";
import entitlementsRouter from "./entitlements";
import overviewRouter from "./overview";
import plansRouter from "./plans";
import registryRouter from "./registry";

const router: IRouter = Router();

router.use(accessRouter);
router.use(overviewRouter);
router.use(registryRouter);
router.use(accountsRouter);
router.use(plansRouter);
router.use(entitlementsRouter);

export default router;
