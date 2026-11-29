import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

export function hashAccountNumber(portfolioCode: string, accountNumber: string) {
  const normalized = accountNumber.replace(/\s+/g, "").toUpperCase();
  return createHash("sha256").update(`${portfolioCode}:${normalized}`).digest("hex");
}

export function maskAccountNumber(accountNumber: string) {
  const digits = accountNumber.replace(/\D/g, "");
  const last4 = digits.slice(-4).padStart(4, "•");
  return `•••• •••• ${last4}`;
}

export function last4(value: string) {
  return value.replace(/\D/g, "").slice(-4).padStart(4, "0");
}

export function maskPhone(phone: string) {
  const digits = phone.replace(/\D/g, "").slice(-10);
  return `+91 ••••• ${digits.slice(-4)}`;
}

export function maskEmail(email: string | null | undefined) {
  if (!email) return "—";
  const [user, domain] = email.split("@");
  if (!domain) return "•••";
  return `${user.slice(0, 2)}•••@${domain}`;
}

function dataKey() {
  const secret = process.env.DATA_ENCRYPTION_KEY ?? process.env.AUTH_SECRET;
  if (!secret) throw new Error("DATA_ENCRYPTION_KEY or AUTH_SECRET must be configured");
  return createHash("sha256").update(secret).digest();
}

export function encryptSensitive(value: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", dataKey(), iv);
  const encrypted = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `enc:v2:${iv.toString("base64url")}:${tag.toString("base64url")}:${encrypted.toString("base64url")}`;
}

export function decryptSensitive(value: string) {
  const parts = value.split(":");
  if (parts.length !== 5 || parts[0] !== "enc" || parts[1] !== "v2") {
    throw new Error("Unsupported encrypted value format");
  }
  const iv = Buffer.from(parts[2], "base64url");
  const tag = Buffer.from(parts[3], "base64url");
  const data = Buffer.from(parts[4], "base64url");
  const decipher = createDecipheriv("aes-256-gcm", dataKey(), iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(data), decipher.final()]).toString("utf8");
}

export function randomToken(bytes = 24) {
  return randomBytes(bytes).toString("base64url");
}

export function sha256(value: string) {
  return createHash("sha256").update(value).digest("hex");
}
