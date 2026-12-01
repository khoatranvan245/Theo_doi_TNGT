import "dotenv/config";
import { startServer } from "./src/server.js";
import prisma from "./src/config/prisma.js";

try {
  await startServer();
} catch (error) {
  console.error("Không thể khởi động backend:", error.message);
  await prisma.$disconnect();
  process.exitCode = 1;
}
