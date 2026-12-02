import express from "express";
import apiRouter from "./routes/api.routes.js";
import { errorHandler } from "./middleware/error.middleware.js";

const app = express();

app.use(express.json({ limit: "50mb" }));
app.use(express.text({ type: "text/plain", limit: "50mb" }));
app.use("/api", (_request, response, next) => {
  response.setHeader("Cache-Control", "no-store");
  next();
}, apiRouter);
app.use(errorHandler);

export default app;
