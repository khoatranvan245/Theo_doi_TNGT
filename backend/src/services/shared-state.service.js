import { InputError } from "../utils/errors.js";

// Separate rows keep Excel imports from replacing settings or case files.
const keys = ["settings", "handling"];
const isObject = value => value !== null && typeof value === "object" && !Array.isArray(value);
const settingsFields = [
  "orgParent", "orgName", "docNo", "place", "signer", "signerName",
  "cfg", "dupPolicy", "routeAlias", "routeFix", "deletedRouteFiles",
];

export class StateConflict extends Error {
  constructor() {
    super("Dữ liệu đã thay đổi trên máy khác. Hãy tải lại trang trước khi lưu.");
  }
}

function validate(key, value) {
  if (key === "handling") {
    if (!Array.isArray(value) || value.some(item =>
      !isObject(item) || typeof item.route !== "string" ||
      !Number.isFinite(item.kmFrom) || !Number.isFinite(item.kmTo) ||
      (item.steps != null && !isObject(item.steps)) ||
      ["office", "type", "status", "resp", "kn", "solution", "deadline", "note", "updated"]
        .some(field => item[field] != null && typeof item[field] !== "string")
    )) throw new InputError("Hồ sơ xử lý không hợp lệ");
    return value;
  }
  if (!isObject(value) || !isObject(value.cfg) ||
      Object.values(value.cfg).some(n => !Number.isFinite(n) || n < 0) ||
      ["orgParent", "orgName", "docNo", "place", "signer", "signerName"]
        .some(field => value[field] != null && typeof value[field] !== "string") ||
      ["routeAlias", "routeFix"].some(field => value[field] != null && !isObject(value[field])) ||
      (value.deletedRouteFiles != null && !Array.isArray(value.deletedRouteFiles)) ||
      (value.dupPolicy != null && !["keep", "update"].includes(value.dupPolicy))) {
    throw new InputError("Cài đặt không hợp lệ");
  }
  return Object.fromEntries(settingsFields.filter(k => Object.hasOwn(value, k)).map(k => [k, value[k]]));
}

export async function getSharedState(prisma, isAdmin) {
  const rows = await prisma.excelImportState.findMany({
    where: { id: { in: keys } }, select: { id: true, data: true },
  });
  const state = Object.fromEntries(rows.map(row => [row.id, row.data]));
  if (!isAdmin && state.handling) {
    state.handling.value = state.handling.value.map(({office, route, kmFrom, kmTo, status, deadline, solution, resp, kn}) =>
      ({office, route, kmFrom, kmTo, status, deadline, solution, resp, kn}));
  }
  return state;
}

export async function saveSharedState(prisma, input) {
  if (!isObject(input) || !Object.keys(input).length || Object.keys(input).some(k => !keys.includes(k))) {
    throw new InputError("Dữ liệu dùng chung không hợp lệ");
  }
  const updates = keys.filter(k => Object.hasOwn(input, k)).map(key => {
    const { version, value } = input[key] ?? {};
    if (!Number.isSafeInteger(version) || version < 0) throw new InputError("Phiên bản không hợp lệ");
    return { key, version, data: { version: version + 1, value: validate(key, value) } };
  });
  try {
    return await prisma.$transaction(async tx => {
      const versions = {};
      for (const { key, version, data } of updates) {
        if (version === 0) {
          await tx.excelImportState.create({ data: { id: key, data } });
        } else {
          const result = await tx.excelImportState.updateMany({
            where: { id: key, data: { path: ["version"], equals: version } },
            data: { data },
          });
          if (!result.count) throw new StateConflict();
        }
        versions[key] = data.version;
      }
      return versions;
    });
  } catch (error) {
    if (error.code === "P2002") throw new StateConflict();
    throw error;
  }
}
