import { Prisma } from "@prisma/client";
import { randomBytes } from "node:crypto";
import {
  createSessionToken,
  hashPassword,
  hashSessionToken,
  normalizeEmail,
  publicUser,
  userAccountInput,
  validatePassword,
  verifyPassword,
} from "../utils/auth.js";
import { InputError } from "../utils/errors.js";

export const SESSION_TTL_MS = 8 * 60 * 60 * 1000;

const failedLogins = new Map();
const dummyPasswordHash = await hashPassword(
  `${randomBytes(32).toString("base64url")}Aa1!`,
);

function tooManyLoginAttempts(ip) {
  const attempt = failedLogins.get(ip);
  if (!attempt || attempt.resetAt <= Date.now()) {
    failedLogins.delete(ip);
    return false;
  }
  return attempt.count >= 8;
}

function recordFailedLogin(ip) {
  const now = Date.now();
  const attempt = failedLogins.get(ip);
  if (!attempt && failedLogins.size >= 10000) {
    for (const [key, value] of failedLogins) {
      if (value.resetAt <= now) failedLogins.delete(key);
    }
    if (failedLogins.size >= 10000) return;
  }
  if (!attempt || attempt.resetAt <= now) {
    failedLogins.set(ip, { count: 1, resetAt: now + 15 * 60 * 1000 });
  } else {
    attempt.count++;
  }
}

export async function findCurrentSession(prisma, token) {
  const tokenHash = hashSessionToken(token);
  if (!tokenHash) return null;
  const [session] = await prisma.$queryRaw`
    SELECT s."expiresAt", u.id, u.email, u.name, u.role::text AS role, u.active, u."createdAt"
    FROM "AuthSession" s JOIN "User" u ON u.id = s."userId"
    WHERE s."tokenHash" = ${tokenHash}
  `;
  if (!session) return null;
  const { expiresAt, ...user } = session;
  if (expiresAt <= new Date() || !user.active) {
    await prisma.authSession.deleteMany({ where: { tokenHash } });
    return null;
  }
  return { tokenHash, user };
}

export async function loginUser(prisma, data, ip) {
  if (tooManyLoginAttempts(ip)) {
    return {
      status: 429,
      error: "Đăng nhập tạm thời bị giới hạn. Vui lòng thử lại sau 15 phút.",
    };
  }
  let email;
  try {
    email = normalizeEmail(data?.email);
  } catch {
    recordFailedLogin(ip);
    await verifyPassword(
      typeof data?.password === "string" ? data.password.slice(0, 1024) : "",
      dummyPasswordHash,
    );
    return { status: 401, error: "Email hoặc mật khẩu không chính xác" };
  }
  const password = data?.password;
  const user = await prisma.user.findUnique({ where: { email } });
  const passwordMatches = await verifyPassword(
    typeof password === "string" ? password.slice(0, 1024) : "",
    user?.passwordHash ?? dummyPasswordHash,
  );
  if (
    !user ||
    !user.active ||
    !passwordMatches ||
    typeof password !== "string" ||
    Buffer.byteLength(password) > 1024
  ) {
    recordFailedLogin(ip);
    return { status: 401, error: "Email hoặc mật khẩu không chính xác" };
  }
  failedLogins.delete(ip);
  const { token, tokenHash } = createSessionToken();
  await prisma.authSession.create({
    data: {
      tokenHash,
      userId: user.id,
      expiresAt: new Date(Date.now() + SESSION_TTL_MS),
    },
  });
  return { token, user: publicUser(user) };
}

export async function logoutUser(prisma, token) {
  const tokenHash = hashSessionToken(token);
  if (tokenHash) await prisma.authSession.deleteMany({ where: { tokenHash } });
}

export async function listUsers(prisma) {
  const users = await prisma.user.findMany({
    select: { id: true, email: true, name: true, role: true, active: true, createdAt: true },
    orderBy: [{ createdAt: "asc" }, { email: "asc" }],
  });
  return users.map(publicUser);
}

export async function createUser(prisma, input) {
  const account = userAccountInput(input, { passwordRequired: true });
  const passwordHash = await hashPassword(account.password);
  const user = await prisma.user.create({
    data: {
      name: account.name,
      email: account.email,
      role: account.role,
      passwordHash,
    },
  });
  return publicUser(user);
}

export async function updateUser(prisma, id, input, session) {
  if (typeof id !== "string" || !id.trim()) {
    throw new InputError("Cần cung cấp id tài khoản");
  }
  const account = userAccountInput(input);
  const passwordHash = account.password
    ? await hashPassword(account.password)
    : undefined;
  const user = await prisma.$transaction(
    async (transaction) => {
      const existing = await transaction.user.findUnique({ where: { id } });
      if (!existing) return null;
      const active = account.active ?? existing.active;
      if (existing.id === session.user.id && (account.role !== "ADMIN" || !active)) {
        throw new InputError("Không thể hạ quyền hoặc vô hiệu hóa tài khoản đang đăng nhập");
      }
      if (
        existing.role === "ADMIN" &&
        existing.active &&
        (account.role !== "ADMIN" || !active)
      ) {
        const activeAdmins = await transaction.user.count({
          where: { role: "ADMIN", active: true },
        });
        if (activeAdmins <= 1) {
          throw new InputError("Phải luôn có ít nhất một admin đang hoạt động");
        }
      }
      const updated = await transaction.user.update({
        where: { id },
        data: {
          name: account.name,
          email: account.email,
          role: account.role,
          active,
          ...(passwordHash ? { passwordHash } : {}),
        },
      });
      if (
        account.role !== existing.role ||
        active !== existing.active ||
        passwordHash
      ) {
        const where = { userId: id };
        if (id === session.user.id && passwordHash) {
          where.tokenHash = { not: session.tokenHash };
        }
        await transaction.authSession.deleteMany({ where });
      }
      return updated;
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );
  return user ? publicUser(user) : null;
}

export async function deleteUser(prisma, id, session) {
  if (typeof id !== "string" || !id.trim()) {
    throw new InputError("Cần cung cấp id tài khoản");
  }
  return prisma.$transaction(
    async (transaction) => {
      const existing = await transaction.user.findUnique({ where: { id } });
      if (!existing) return false;
      if (existing.id === session.user.id) {
        throw new InputError("Không thể xóa tài khoản đang đăng nhập");
      }
      if (existing.role === "ADMIN" && existing.active) {
        const activeAdmins = await transaction.user.count({
          where: { role: "ADMIN", active: true },
        });
        if (activeAdmins <= 1) {
          throw new InputError("Phải luôn có ít nhất một admin đang hoạt động");
        }
      }
      await transaction.user.delete({ where: { id } });
      return true;
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );
}

export async function ensureBootstrapAdmin(prisma, environment = process.env) {
  const emailSetting = environment.ADMIN_EMAIL?.trim();
  const passwordSetting = environment.ADMIN_PASSWORD;
  if (Boolean(emailSetting) !== Boolean(passwordSetting)) {
    throw new Error("Cần cấu hình đồng thời ADMIN_EMAIL và ADMIN_PASSWORD trong backend/.env");
  }
  const activeAdminCount = await prisma.user.count({
    where: { role: "ADMIN", active: true },
  });
  if (activeAdminCount) return;
  if (!emailSetting || !passwordSetting) {
    throw new Error(
      "Chưa có admin hoạt động. Hãy cấu hình ADMIN_EMAIL và ADMIN_PASSWORD trong backend/.env rồi khởi động lại.",
    );
  }
  const email = normalizeEmail(emailSetting);
  validatePassword(passwordSetting);
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing && existing.role !== "ADMIN") {
    throw new Error("ADMIN_EMAIL đã thuộc tài khoản không có quyền admin");
  }
  if (!existing) {
    await prisma.user.create({
      data: {
        email,
        name: environment.ADMIN_NAME?.trim() || "Quản trị viên",
        passwordHash: await hashPassword(passwordSetting),
        role: "ADMIN",
      },
    });
  }
  const activeAdmins = await prisma.user.count({
    where: { role: "ADMIN", active: true },
  });
  if (!activeAdmins) {
    throw new Error("Tài khoản bootstrap không hoạt động; cần khôi phục quyền admin trước khi chạy server");
  }
}
