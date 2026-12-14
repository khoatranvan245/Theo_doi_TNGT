import assert from "node:assert/strict";
import test from "node:test";
import {
  createSessionToken,
  hashPassword,
  hashSessionToken,
  normalizeEmail,
  publicUser,
  userAccountInput,
  verifyPassword,
} from "../src/utils/auth.js";

test("password hashes are salted and verify only the matching password", async () => {
  const first = await hashPassword("VerySecure-Test-Password-1");
  const second = await hashPassword("VerySecure-Test-Password-1");

  assert.notEqual(first, second);
  assert.equal(await verifyPassword("VerySecure-Test-Password-1", first), true);
  assert.equal(await verifyPassword("wrong-password", first), false);
  assert.equal(await verifyPassword("VerySecure-Test-Password-1", "invalid"), false);
});

test("user account input normalizes email and enforces role and password", () => {
  assert.deepEqual(
    userAccountInput(
      {
        name: "  Nhân viên  ",
        email: " EMPLOYEE@EXAMPLE.COM ",
        role: "EMPLOYEE",
        password: "VerySecure-Test-Password-1",
      },
      { passwordRequired: true },
    ),
    {
      name: "Nhân viên",
      email: "employee@example.com",
      role: "EMPLOYEE",
      password: "VerySecure-Test-Password-1",
    },
  );
  assert.equal(
    userAccountInput({
      name: "Guest",
      email: "guest@example.com",
      role: "GUEST",
    }).role,
    "GUEST",
  );
  assert.throws(() => normalizeEmail("invalid"), /Email/);
  assert.throws(
    () => userAccountInput({ name: "X", email: "x@example.com", role: "ROOT" }),
    /Vai trò/,
  );
  assert.throws(
    () =>
      userAccountInput({
        name: "X",
        email: "x@example.com",
        role: "EMPLOYEE",
        password: "1234567",
      }),
    /8 ký tự/,
  );
  assert.equal(
    userAccountInput({
      name: "X",
      email: "x@example.com",
      role: "EMPLOYEE",
      password: "12345678",
    }).password,
    "12345678",
  );
});

test("session tokens are random, hashed, and never included in public user data", () => {
  const first = createSessionToken();
  const second = createSessionToken();
  assert.notEqual(first.token, second.token);
  assert.equal(hashSessionToken(first.token), first.tokenHash);
  assert.equal(hashSessionToken("invalid"), null);
  assert.deepEqual(
    publicUser({
      id: "user-1",
      email: "user@example.com",
      name: "User",
      role: "EMPLOYEE",
      active: true,
      createdAt: new Date(0),
      passwordHash: "must-not-leak",
    }),
    {
      id: "user-1",
      email: "user@example.com",
      name: "User",
      role: "EMPLOYEE",
      active: true,
      createdAt: new Date(0),
    },
  );
});
