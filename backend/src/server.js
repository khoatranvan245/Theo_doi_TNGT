import "dotenv/config";
import app from "./app.js";
import prisma from "./config/prisma.js";
import { ensureBootstrapAdmin } from "./services/auth.service.js";

async function startServer() {
  await ensureBootstrapAdmin(prisma);
  const port = Number(process.env.PORT) || 3000;
  const host = process.env.HOST || (process.env.VERCEL ? "0.0.0.0" : "127.0.0.1");
  return app.listen(port, host, () => {
    console.log(`TNGT backend đang chạy tại http://${host}:${port}`);
  });
}

try {
  await startServer();
} catch (error) {
  console.error("Không thể khởi động backend:", error.message);
  await prisma.$disconnect();
  process.exitCode = 1;
}
