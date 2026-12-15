import prisma from "../config/prisma.js";
import {
  createUser,
  deleteUser,
  listUsers,
  loginUser,
  logoutUser,
  updateUser,
} from "../services/auth.service.js";
import { classifyBlackspots } from "../services/blackspot.service.js";
import {
  addIncident,
  clearIncidents,
  deleteIncident,
  listIncidents,
  saveIncidentList,
  updateIncident,
} from "../services/incident.service.js";
import {
  getExcelData,
  importExcel,
  saveExcelData,
} from "../services/excel.service.js";
import {
  readSessionToken,
  SESSION_COOKIE,
  sessionCookieOptions,
} from "../middleware/auth.middleware.js";
import { publicUser } from "../utils/auth.js";
import { getSharedState, saveSharedState, StateConflict } from "../services/shared-state.service.js";

export async function getAction(request, response) {
  const action = request.query.action ?? "incidents";
  if (action === "session") {
    return response.json({
      ok: true,
      data: request.authSession ? publicUser(request.authSession.user) : null,
    });
  }
  if (action === "users") {
    return response.json({ ok: true, data: await listUsers(prisma) });
  }
  if (action === "sharedState") {
    return response.json({ ok: true, data: await getSharedState(prisma, request.authSession.user.role === "ADMIN") });
  }
  if (action === "incidents") {
    return response.json({ ok: true, data: await listIncidents(prisma) });
  }
  if (action === "blackspots") {
    const incidents = (await prisma.incident.findMany()).map((incident) => ({
      ...incident,
      night: incident.night ?? "",
    }));
    return response.json({ ok: true, data: classifyBlackspots(incidents) });
  }
  if (action === "excelData") {
    return response.json({ ok: true, data: await getExcelData(prisma) });
  }
  return response.status(400).json({ ok: false, error: "Action không hợp lệ" });
}

export async function postAction(request, response) {
  const { action, data, id } = request.body ?? {};
  if (action === "login") {
    const result = await loginUser(prisma, data, request.ip);
    if (result.error) {
      return response.status(result.status).json({ ok: false, error: result.error });
    }
    response.cookie(SESSION_COOKIE, result.token, sessionCookieOptions());
    return response.json({ ok: true, data: result.user });
  }
  if (action === "logout") {
    await logoutUser(prisma, readSessionToken(request));
    response.clearCookie(SESSION_COOKIE, sessionCookieOptions());
    return response.json({ ok: true });
  }
  if (action === "createUser") {
    const user = await createUser(prisma, data);
    return response.status(201).json({ ok: true, data: user });
  }
  if (action === "updateUser") {
    const user = await updateUser(prisma, id, data, request.authSession);
    if (!user) {
      return response.status(404).json({ ok: false, error: "Không tìm thấy tài khoản" });
    }
    return response.json({ ok: true, data: user });
  }
  if (action === "deleteUser") {
    const deleted = await deleteUser(prisma, id, request.authSession);
    if (!deleted) {
      return response.status(404).json({ ok: false, error: "Không tìm thấy tài khoản" });
    }
    return response.json({ ok: true });
  }
  if (action === "saveSharedState") {
    try {
      return response.json({ ok: true, data: await saveSharedState(prisma, data) });
    } catch (error) {
      if (error instanceof StateConflict) {
        return response.status(409).json({ ok: false, error: error.message });
      }
      throw error;
    }
  }
  if (action === "add") {
    await addIncident(prisma, data);
  } else if (action === "bulk" || action === "replaceAll") {
    await saveIncidentList(prisma, action, data);
  } else if (action === "saveExcelData") {
    await saveExcelData(prisma, data);
  } else if (action === "importExcel") {
    await importExcel(prisma, data);
  } else if (action === "update") {
    const result = await updateIncident(prisma, data);
    if (result.count === 0) {
      return response.status(404).json({ ok: false, error: "Không tìm thấy vụ TNGT" });
    }
  } else if (action === "delete") {
    await deleteIncident(prisma, id);
  } else if (action === "clearIncidents") {
    await clearIncidents(prisma);
  } else {
    return response.status(400).json({ ok: false, error: "Action không hợp lệ" });
  }
  return response.json({ ok: true });
}
