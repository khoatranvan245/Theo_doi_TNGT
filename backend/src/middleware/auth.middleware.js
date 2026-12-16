import prisma from "../config/prisma.js";
import {
  findCurrentSession,
  SESSION_TTL_MS,
} from "../services/auth.service.js";

export const SESSION_COOKIE = "tngt_session";

export function sessionCookieOptions() {
  const crossOrigin = Boolean(process.env.FRONTEND_ORIGIN);
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production" || crossOrigin,
    sameSite: crossOrigin ? "none" : "strict",
    path: "/api",
    maxAge: SESSION_TTL_MS,
  };
}

export function readSessionToken(request) {
  const cookies = request.headers.cookie?.split(";") ?? [];
  const cookie = cookies.find((value) =>
    value.trim().startsWith(`${SESSION_COOKIE}=`),
  );
  return cookie?.trim().slice(SESSION_COOKIE.length + 1) ?? null;
}

export async function loadOptionalSession(request, response, next) {
  try {
    request.authSession = await findCurrentSession(prisma, readSessionToken(request));
    next();
  } catch (error) {
    next(error);
  }
}

export function requireApiReadAccess(request, response, next) {
  const action = request.query.action ?? "incidents";
  if (action === "session") {
    if (!request.authSession && readSessionToken(request)) {
      response.clearCookie(SESSION_COOKIE, sessionCookieOptions());
    }
    return next();
  }
  if (!request.authSession) {
    return response.status(401).json({ ok: false, error: "Vui lòng đăng nhập" });
  }
  if ((action === "users" || action === "excelHistory") && request.authSession.user.role !== "ADMIN") {
    return response.status(403).json({
      ok: false,
      error: "Bạn không có quyền thực hiện thao tác này",
    });
  }
  return next();
}

const EMPLOYEE_WRITE_ACTIONS = new Set(["add", "bulk"]);

export function canWriteAction(role, action) {
  return role === "ADMIN" ||
    (role === "EMPLOYEE" && EMPLOYEE_WRITE_ACTIONS.has(action));
}

export async function requireApiWriteAccess(request, response, next) {
  const action = request.body?.action;
  if (action === "login" || action === "logout") return next();
  try {
    request.authSession = await findCurrentSession(prisma, readSessionToken(request));
  } catch (error) {
    return next(error);
  }
  if (!request.authSession) {
    return response.status(401).json({ ok: false, error: "Vui lòng đăng nhập" });
  }
  if (!canWriteAction(request.authSession.user.role, action)) {
    return response.status(403).json({
      ok: false,
      error: "Bạn không có quyền thực hiện thao tác này",
    });
  }
  return next();
}
