import express from "express";
import { trackPageVisit } from "../controllers/analyticsController.js";

const router = express.Router();

router.post("/track", trackPageVisit);

export default router;
