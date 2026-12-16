import { StateConflict } from "../services/shared-state.service.js";
import { Prisma } from "@prisma/client";
import { InputError } from "../utils/errors.js";

export function errorHandler(error, _request, response, _next) {
  if (error instanceof StateConflict) {
    return response.status(409).json({ ok: false, error: error.message });
  }
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
    if (error.meta?.target?.includes?.("email")) {
      return response.status(409).json({ ok: false, error: "Email này đã được sử dụng" });
    }
    return response.status(409).json({ ok: false, error: "ID vụ TNGT đã tồn tại" });
  }
  if (error instanceof SyntaxError) {
    return response.status(400).json({ ok: false, error: "JSON không hợp lệ" });
  }
  if (error instanceof InputError) {
    return response.status(400).json({ ok: false, error: error.message });
  }
  console.error(error);
  return response.status(500).json({ ok: false, error: "Lỗi máy chủ" });
}
