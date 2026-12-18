import { readFile } from "node:fs/promises";

export async function migrate(db, name) {
  const file = new URL("../prisma/migrations/" + name + "/migration.sql", import.meta.url);
  const sql = await readFile(file, "utf8");
  await db.$transaction(async tx => {
    for (const statement of sql.replace(/^--.*$/gm, "").split(";")) {
      if (!statement.trim() || /^(BEGIN|COMMIT|CREATE SCHEMA)/.test(statement.trim())) continue;
      await tx.$executeRawUnsafe(statement);
    }
  });
}
