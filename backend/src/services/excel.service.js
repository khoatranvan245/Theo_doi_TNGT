import { InputError } from "../utils/errors.js";
import { incidentList } from "./incident.service.js";

export function excelImportData(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new InputError("Dữ liệu Excel không hợp lệ");
  }
  const arrays = ["routeSheets", "routeReg", "regDel", "reports", "companies"];
  const data = {};
  for (const field of arrays) {
    const value = input[field] ?? [];
    if (!Array.isArray(value)) {
      throw new InputError(`Trường ${field} phải là một danh sách`);
    }
    data[field] = value;
  }
  const routeMap = input.routeMap ?? {};
  if (!routeMap || typeof routeMap !== "object" || Array.isArray(routeMap)) {
    throw new InputError("Trường routeMap phải là một đối tượng");
  }
  data.routeMap = routeMap;
  return data;
}

export async function getExcelData(prisma) {
  const saved = await prisma.excelImportState.findUnique({
    where: { id: "primary" },
  });
  return saved?.data ?? excelImportData({});
}

function upsertExcelState(prisma, data) {
  return prisma.excelImportState.upsert({
    where: { id: "primary" },
    create: { id: "primary", data },
    update: { data },
    select: { id: true },
  });
}

export async function saveExcelData(prisma, input) {
  await upsertExcelState(prisma, excelImportData(input));
}

export async function importExcel(prisma, input) {
  if (!Array.isArray(input?.incidents)) {
    throw new InputError("data.incidents phải là một danh sách");
  }
  const incidents = incidentList(input.incidents);
  const excelData = excelImportData(input.excelData);
  // Keep all writes atomic without the interactive transaction timeout.
  const writes = [prisma.incident.deleteMany()];
  if (incidents.length) {
    writes.push(prisma.incident.createMany({ data: incidents }));
  }
  writes.push(upsertExcelState(prisma, excelData));
  await prisma.$transaction(writes);
}
