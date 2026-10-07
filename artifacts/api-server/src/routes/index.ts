import { Router, type IRouter } from "express";
import healthRouter from "./health";
import itineraryRouter from "./itinerary";
import shareRouter from "./share";
import feedbackRouter from "./feedback";
import adminRouter from "./admin";
import exploreRouter from "./explore";

const router: IRouter = Router();

router.use(healthRouter);
router.use(itineraryRouter);
router.use(shareRouter);
router.use(feedbackRouter);
router.use(adminRouter);
router.use(exploreRouter);

export default router;
