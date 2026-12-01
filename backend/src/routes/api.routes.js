import { Router } from "express";
import { getAction, postAction } from "../controllers/api.controller.js";
import {
  loadOptionalSession,
  requireApiReadAccess,
  requireApiWriteAccess,
} from "../middleware/auth.middleware.js";

const router = Router();

function parseTextJsonBody(request, _response, next) {
  if (typeof request.body === "string") {
    try {
      request.body = JSON.parse(request.body);
    } catch (error) {
      return next(error);
    }
  }
  return next();
}

router.get("/", loadOptionalSession, requireApiReadAccess, getAction);
router.post("/", parseTextJsonBody, requireApiWriteAccess, postAction);

export default router;
