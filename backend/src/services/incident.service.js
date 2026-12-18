import { InputError } from "../utils/errors.js";

const stringFields = [
  "datetime", "route", "routeType", "level", "vehicles", "roadCondition",
  "atgt", "cause", "office", "narrative", "createdAt", "mgmt", "project",
  "company", "src", "period", "periodLabel", "side", "shape",
  "roadDamage", "vehicleDamage", "police", "assessment",
  "province", "sectionName", "infraCause",
];
const numberFields = ["km", "m", "lat", "lng", "deaths", "injured", "dense"];

export { stringFields, numberFields };

export function incidentData(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new InputError("Dữ liệu vụ TNGT không hợp lệ");
  }
  if (typeof input.id !== "string" || !input.id.trim()) {
    throw new InputError("Mỗi vụ TNGT cần có id");
  }

  const data = { id: input.id.trim() };
  for (const field of stringFields) {
    const value = input[field];
    if (value !== undefined && value !== null && typeof value !== "string") {
      throw new InputError(`Trường ${field} phải là chuỗi`);
    }
    data[field] = value ?? "";
  }
  for (const field of numberFields) {
    const value = input[field];
    const number = value === undefined || value === null || value === "" ? 0 : Number(value);
    if (!Number.isFinite(number)) {
      throw new InputError(`Trường ${field} phải là số hữu hạn`);
    }
    if (["deaths", "injured"].includes(field) && !Number.isInteger(number)) {
      throw new InputError(`Trường ${field} phải là số nguyên`);
    }
    data[field] = number;
  }
  const night = input.night;
  if (night === undefined || night === null || night === "") {
    data.night = null;
  } else {
    const number = Number(night);
    if (!Number.isInteger(number) || ![0, 1].includes(number)) {
      throw new InputError("Trường night phải là 0, 1 hoặc để trống");
    }
    data.night = number;
  }
  return data;
}

export function responseIncident(incident) {
  return { ...incident, night: incident.night ?? "" };
}

export function incidentList(input) {
  if (!Array.isArray(input)) throw new InputError("data phải là một danh sách");
  const incidents = input.map(incidentData);
  const ids = new Set();
  for (const incident of incidents) {
    if (ids.has(incident.id)) {
      throw new InputError(`ID ${incident.id} bị lặp trong danh sách`);
    }
    ids.add(incident.id);
  }
  return incidents;
}

export async function listIncidents(prisma) {
  // The dashboard and exports need the full dataset. Read the flat rows via
  // Prisma's raw result path and normalize night without copying every record.
  const rows = await prisma.$queryRaw`
    SELECT id, datetime, route, "routeType", km, m, lat, lng, level, deaths, injured,
           vehicles, "roadCondition", atgt, cause, office, narrative, "createdAt",
           mgmt, project, company, src, period, "periodLabel", side, shape, dense,
           night, "roadDamage", "vehicleDamage", police, assessment, province,
           "sectionName", "infraCause"
    FROM "Incident" ORDER BY datetime, id
  `;
  for (const row of rows) row.night ??= "";
  return rows;
}

export async function addIncident(prisma, input) {
  const incident = incidentData(input);
  incident.createdAt ||= new Date().toISOString();
  await prisma.incident.create({ data: incident });
}

export async function saveIncidentList(prisma, action, input, source) {
  const incidents = incidentList(input);
  if (source && (!Array.isArray(source.files) || source.files.some(file => typeof file !== "string"))) {
    throw new InputError("Tên file nhập không hợp lệ");
  }
  await prisma.$transaction(async (transaction) => {
    if (action === "replaceAll") await transaction.incident.deleteMany();
    const { count } = incidents.length
      ? await transaction.incident.createMany({ data: incidents, skipDuplicates: action === "bulk" })
      : { count: 0 };
    if (source) {
      const { version } = await transaction.excelRevision.findUniqueOrThrow({ where: { id: 1 } });
      await transaction.excelImport.create({ data: {
        ...source, revision: version, incidentCount: count, collections: [],
      } });
    }
  });
}

export async function updateIncident(prisma, input) {
  const incident = incidentData(input);
  return prisma.incident.updateMany({
    where: { id: incident.id },
    data: Object.fromEntries(
      Object.entries(incident).filter(([field]) => field !== "id"),
    ),
  });
}

export async function deleteIncident(prisma, id) {
  if (typeof id !== "string" || !id.trim()) {
    throw new InputError("Cần cung cấp id vụ TNGT");
  }
  await prisma.incident.deleteMany({ where: { id } });
}

export async function clearIncidents(prisma) {
  return prisma.incident.deleteMany();
}
