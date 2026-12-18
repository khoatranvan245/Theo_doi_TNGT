import { toast } from "./format.js";
import { gsGet, gsPost } from "./api.js";
import { createExcelStore } from "../excel/excelStore.js";

/* ============ LƯU TRỮ ============ */
const connection = {
  connected: false,
  initializing: true,
  importDepth: 0,
};

const databaseManagedKeys = new Set([
  "tngt_routereg",
  "tngt_routemap",
  "tngt_regdel",
  "tngt_reports",
  "tngt_companies",
]);
const LS = {
  get(k, d) {
    try {
      const v = localStorage.getItem(k);
      return v ? JSON.parse(v) : d;
    } catch (e) {
      return d;
    }
  },
  set(k, v) {
    if (databaseManagedKeys.has(k)) {
      if (connection.importDepth || connection.connected) {
        if (!connection.importDepth && !connection.initializing) {
          scheduleExcelDataSave();
        }
        return;
      }
    }
    try {
      localStorage.setItem(k, JSON.stringify(v));
    } catch (e) {
      toast("Không lưu được vào trình duyệt: " + e.message);
    }
  },
};
const idb = {
  db: null,
  open() {
    return new Promise((res, rej) => {
      if (this.db) return res(this.db);
      const r = indexedDB.open("tngt_khu3", 1);
      r.onupgradeneeded = () => r.result.createObjectStore("kv");
      r.onsuccess = () => {
        this.db = r.result;
        res(this.db);
      };
      r.onerror = () => rej(r.error);
    });
  },
  async get(k) {
    const db = await this.open();
    return new Promise((res) => {
      const q = db.transaction("kv").objectStore("kv").get(k);
      q.onsuccess = () => res(q.result);
      q.onerror = () => res(undefined);
    });
  },
  async set(k, v) {
    const db = await this.open();
    return new Promise((res, rej) => {
      const t = db.transaction("kv", "readwrite");
      t.objectStore("kv").put(v, k);
      t.oncomplete = () => res();
      t.onerror = () => rej(t.error);
    });
  },
  async del(k) {
    const db = await this.open();
    return new Promise((res) => {
      const t = db.transaction("kv", "readwrite");
      t.objectStore("kv").delete(k);
      t.oncomplete = () => res();
    });
  },
};
const DEFAULT_SETTINGS = {
  orgParent: "CỤC ĐƯỜNG BỘ VIỆT NAM",
  orgName: "KHU QUẢN LÝ ĐƯỜNG BỘ III",
  docNo: "     /BC-KQLĐBIII",
  place: "Đà Nẵng",
  signer: "KHU TRƯỞNG",
  signerName: "",
  gsUrl: "/api",
  cfg: {
    segLen: 1,
    months: 12,
    bdDeathCases: 2,
    bdTotal: 3,
    bdTotalDeath: 1,
    bdInjOnly: 4,
    ptCollision: 5,
    ptDeath: 1,
    ptInjMin: 1,
    ptInfra: 1,
    excludeNonInfra: 0,
  },
};

function normalizeSettings(input = {}) {
  return {
    ...DEFAULT_SETTINGS,
    ...input,
    cfg: { ...DEFAULT_SETTINGS.cfg, ...input.cfg },
    dupPolicy: input.dupPolicy === "update" ? "update" : "keep",
    gsUrl: "/api",
  };
}
const S = {
  incidents: [],
  settings: normalizeSettings(),
  routeSheets: [],
  routeMap: LS.get("tngt_routemap", {}),
  routeReg: LS.get("tngt_routereg", []),
  reports: LS.get("tngt_reports", []),
  companies: LS.get("tngt_companies", []),
  regDel: LS.get("tngt_regdel", []),
  handling: [],
};

function scheduleExcelDataSave() {
  if (!connection.connected || connection.importDepth || connection.initializing) return;
  return queueBackendWrite(
    () => excelStore.save(),
    "Không lưu được dữ liệu Excel lên backend",
  );
}

function queueBackendWrite(write, errorMessage) {
  const pending = backendWriteQueue.catch(() => {}).then(write);
  backendWriteQueue = pending;
  pending.catch((err) => {
    console.error(errorMessage, err);
    toast(errorMessage + ": " + err.message);
  });
  return pending;
}

let backendWriteQueue = Promise.resolve();
const excelStore = createExcelStore(S, gsGet, gsPost);

export {
  DEFAULT_SETTINGS,
  LS,
  S,
  backendWriteQueue,
  connection,
  excelStore,
  idb,
  normalizeSettings,
  queueBackendWrite,
  scheduleExcelDataSave,
};
