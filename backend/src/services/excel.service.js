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

export async function saveExcelData(prisma, input) {
  const data = excelImportData(input);
  await prisma.excelImportState.upsert({
    where: { id: "primary" },
    create: { id: "primary", data },
    update: { data },
  });
}

export async function importExcel(prisma, input) {
  if (!Array.isArray(input?.incidents)) {
    throw new InputError("data.incidents phải là một danh sách");
  }
  const incidents = incidentList(input.incidents);
  const excelData = excelImportData(input.excelData);
  await prisma.$transaction(async (transaction) => {
    await transaction.incident.deleteMany();
    if (incidents.length) {
      await transaction.incident.createMany({ data: incidents });
    }
    await transaction.excelImportState.upsert({
      where: { id: "primary" },
      create: { id: "primary", data: excelData },
      update: { data: excelData },
    });
  });
}
