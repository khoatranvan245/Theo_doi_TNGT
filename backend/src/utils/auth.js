import {
  createHash,
  randomBytes,
  scrypt as scryptCallback,
  timingSafeEqual,
} from "node:crypto";
import { promisify } from "node:util";
import { InputError } from "./errors.js";

const scrypt = promisify(scryptCallback);
const PASSWORD_BYTES = 64;
const PASSWORD_MIN_LENGTH = 8;
const PASSWORD_MAX_BYTES = 1024;
const SALT_BYTES = 16;

export function normalizeEmail(value) {
  if (typeof value !== "string") throw new InputError("Email không hợp lệ");
  const email = value.trim().toLowerCase();
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new InputError("Email không hợp lệ");
  }
  return email;
}

export function validatePassword(value) {
  if (typeof value !== "string") throw new InputError("Mật khẩu không hợp lệ");
  if (
    [...value].length < PASSWORD_MIN_LENGTH ||
    Buffer.byteLength(value) > PASSWORD_MAX_BYTES
  ) {
    throw new InputError("Mật khẩu phải có ít nhất 8 ký tự và không vượt quá 1024 byte");
  }
  return value;
}

export async function hashPassword(password) {
  validatePassword(password);
  const salt = randomBytes(SALT_BYTES);
  const derived = await scrypt(password, salt, PASSWORD_BYTES, {
    N: 16384,
    r: 8,
    p: 1,
    maxmem: 32 * 1024 * 1024,
  });
  return `scrypt$${salt.toString("base64url")}$${derived.toString("base64url")}`;
}

export async function verifyPassword(password, storedHash) {
  if (typeof password !== "string" || typeof storedHash !== "string") return false;
  const [algorithm, saltText, keyText, extra] = storedHash.split("$");
  if (algorithm !== "scrypt" || !saltText || !keyText || extra !== undefined) return false;
  try {
    const salt = Buffer.from(saltText, "base64url");
    const expected = Buffer.from(keyText, "base64url");
    if (salt.length !== SALT_BYTES || expected.length !== PASSWORD_BYTES) return false;
    const actual = await scrypt(password, salt, PASSWORD_BYTES, {
      N: 16384,
      r: 8,
      p: 1,
      maxmem: 32 * 1024 * 1024,
    });
    return timingSafeEqual(actual, expected);
  } catch {
    return false;
  }
}

export function createSessionToken() {
  const token = randomBytes(32).toString("base64url");
  const tokenHash = createHash("sha256").update(token).digest("hex");
  return { token, tokenHash };
}

export function hashSessionToken(token) {
  if (typeof token !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(token)) return null;
  return createHash("sha256").update(token).digest("hex");
}

export function userAccountInput(input, { passwordRequired = false } = {}) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new InputError("Thông tin tài khoản không hợp lệ");
  }
  const name = typeof input.name === "string" ? input.name.trim() : "";
  if (!name || name.length > 120) {
    throw new InputError("Họ tên phải có từ 1 đến 120 ký tự");
  }
  if (!["ADMIN", "GUEST", "EMPLOYEE"].includes(input.role)) {
    throw new InputError("Vai trò không hợp lệ");
  }
  const account = {
    name,
    email: normalizeEmail(input.email),
    role: input.role,
  };
  if (passwordRequired || (input.password !== undefined && input.password !== "")) {
    account.password = validatePassword(input.password);
  }
  if (input.active !== undefined) {
    if (typeof input.active !== "boolean") {
      throw new InputError("Trạng thái tài khoản không hợp lệ");
    }
    account.active = input.active;
  }
  return account;
}

export function publicUser(user) {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    active: user.active,
    createdAt: user.createdAt,
  };
}
