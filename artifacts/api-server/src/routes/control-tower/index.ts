import { Router, type IRouter } from "express";
import accessRouter from "./access";
import accountsRouter from "./accounts";
import overviewRouter from "./overview";
import registryRouter from "./registry";

const router: IRouter = Router();

router.use(accessRouter);
router.use(overviewRouter);
router.use(registryRouter);
router.use(accountsRouter);

export default router;
