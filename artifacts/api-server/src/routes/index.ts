import { Router, type IRouter } from "express";
import healthRouter from "./health";
import itineraryRouter from "./itinerary";
import shareRouter from "./share";
import feedbackRouter from "./feedback";

const router: IRouter = Router();

router.use(healthRouter);
router.use(itineraryRouter);
router.use(shareRouter);
router.use(feedbackRouter);

export default router;
