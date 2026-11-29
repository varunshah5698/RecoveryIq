import { afterEach, describe, expect, it } from "vitest";
import {
  REMEMBER_DAYS,
  SESSION_HOURS,
  SessionConfigError,
  sessionCookieOptions,
  sessionMaxAge,
  signSession,
  verifySession,
  type SessionPayload,
} from "@/lib/session";

const SECRET = "test-session-secret-that-is-long-enough-32";

const base: SessionPayload = {
  sub: "u1",
  email: "executive@recoveriq.demo",
  name: "Demo Executive",
  role: "EXECUTIVE",
  branchId: null,
  agentId: null,
  borrowerId: null,
};

const original = process.env.AUTH_SECRET;

function setSecret(value: string | undefined) {
  if (value === undefined) delete process.env.AUTH_SECRET;
  else process.env.AUTH_SECRET = value;
}

afterEach(() => setSecret(original));

describe("session cookie options", () => {
  it("keeps the cookie max age in step with the token lifetime", () => {
    expect(sessionMaxAge(false)).toBe(SESSION_HOURS * 60 * 60);
    expect(sessionMaxAge(true)).toBe(REMEMBER_DAYS * 24 * 60 * 60);
    expect(sessionCookieOptions(false).maxAge).toBe(sessionMaxAge(false));
    expect(sessionCookieOptions(true).maxAge).toBe(sessionMaxAge(true));
  });

  it("is http-only, lax and scoped to the whole app", () => {
    const options = sessionCookieOptions();
    expect(options.httpOnly).toBe(true);
    expect(options.sameSite).toBe("lax");
    expect(options.path).toBe("/");
  });
});

describe("signSession / verifySession", () => {
  it("round-trips the payload", async () => {
    setSecret(SECRET);
    const token = await signSession({ ...base, branchId: "b1", agentId: "a1" }, false);
    const payload = await verifySession(token);
    expect(payload).not.toBeNull();
    expect(payload?.sub).toBe("u1");
    expect(payload?.email).toBe("executive@recoveriq.demo");
    expect(payload?.role).toBe("EXECUTIVE");
    expect(payload?.branchId).toBe("b1");
    expect(payload?.agentId).toBe("a1");
    expect(payload?.borrowerId).toBeNull();
  });

  it("issues an 8 hour token by default and a 30 day token when remembered", async () => {
    setSecret(SECRET);
    const { decodeJwt } = await import("jose");

    const shortClaims = decodeJwt(await signSession(base, false));
    const longClaims = decodeJwt(await signSession(base, true));

    const shortLife = Number(shortClaims.exp) - Number(shortClaims.iat);
    const longLife = Number(longClaims.exp) - Number(longClaims.iat);
    expect(shortLife).toBe(SESSION_HOURS * 60 * 60);
    expect(longLife).toBe(REMEMBER_DAYS * 24 * 60 * 60);
    // Two tokens for the same user must not be identical (fresh jti).
    expect(shortClaims.jti).not.toBe(longClaims.jti);
  });

  it("rejects a token signed with a different secret", async () => {
    setSecret(SECRET);
    const token = await signSession(base, false);
    setSecret(`${SECRET}-rotated`);
    expect(await verifySession(token)).toBeNull();
  });

  it("rejects tampered, empty and malformed tokens", async () => {
    setSecret(SECRET);
    const token = await signSession(base, false);
    const [header, , signature] = token.split(".");
    expect(await verifySession(`${header}.${signature}`)).toBeNull();
    expect(await verifySession("")).toBeNull();
    expect(await verifySession("not-a-jwt")).toBeNull();
  });

  it("refuses to sign without a user id or email", async () => {
    setSecret(SECRET);
    await expect(signSession({ ...base, sub: "" })).rejects.toThrow();
    await expect(signSession({ ...base, email: "  " })).rejects.toThrow();
  });

  it("treats an empty email claim as an invalid session instead of a signed-in user", async () => {
    setSecret(SECRET);
    // Hand-craft a token with the right issuer/audience but no email claim.
    const { SignJWT } = await import("jose");
    const token = await new SignJWT({ role: "EXECUTIVE" })
      .setProtectedHeader({ alg: "HS256", typ: "JWT" })
      .setSubject("u1")
      .setIssuedAt()
      .setIssuer("recoveriq")
      .setAudience("recoveriq-app")
      .setExpirationTime("1h")
      .sign(new TextEncoder().encode(SECRET));

    expect(await verifySession(token)).toBeNull();
  });
});

describe("missing configuration", () => {
  it("throws a config error instead of a silent sign-out", async () => {
    setSecret(undefined);
    await expect(signSession(base, false)).rejects.toBeInstanceOf(SessionConfigError);
    await expect(verifySession("any-token")).rejects.toBeInstanceOf(SessionConfigError);
  });

  it("rejects a secret that is too short to be safe", async () => {
    setSecret("short");
    await expect(verifySession("any-token")).rejects.toBeInstanceOf(SessionConfigError);
  });
});
