import express from "express";
import apiRouter from "./routes/api.routes.js";
import { errorHandler } from "./middleware/error.middleware.js";

const app = express();
const frontendOrigin = process.env.FRONTEND_ORIGIN?.replace(/\/+$/, "");

app.use(express.json({ limit: "50mb" }));
app.use(express.text({ type: "text/plain", limit: "50mb" }));
app.use("/api", (request, response, next) => {
  const origin = request.get("Origin");
  const allowedOrigin = Boolean(frontendOrigin && origin === frontendOrigin);
  if (allowedOrigin) {
    response.setHeader("Access-Control-Allow-Origin", frontendOrigin);
    response.setHeader("Access-Control-Allow-Credentials", "true");
    response.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    response.setHeader("Access-Control-Allow-Headers", "Content-Type");
    response.setHeader("Vary", "Origin");
  }
  if (request.method === "OPTIONS") {
    return response.sendStatus(allowedOrigin ? 204 : 403);
  }
  response.setHeader("Cache-Control", "no-store");
  return next();
}, apiRouter);
app.use(errorHandler);

export default app;
