import express from "express";
import { fileURLToPath } from "node:url";
import path from "node:path";
import apiRouter from "./routes/api.routes.js";
import { errorHandler } from "./middleware/error.middleware.js";

const app = express();
const frontendDist = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
  "..",
  "frontend",
  "dist",
);

app.use(express.json({ limit: "50mb" }));
app.use(express.text({ type: "text/plain", limit: "50mb" }));
app.use("/api", (_request, response, next) => {
  response.setHeader("Cache-Control", "no-store");
  next();
}, apiRouter);
app.use(express.static(frontendDist));
app.get(/.*/, (_request, response) =>
  response.sendFile(path.join(frontendDist, "index.html")),
);
app.use(errorHandler);

export default app;
