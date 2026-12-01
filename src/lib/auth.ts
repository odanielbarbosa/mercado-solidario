import crypto from "node:crypto";
import { cookies } from "next/headers";

export interface SessionVolunteer {
  id: number;
  name: string;
  phone: string;
}

const COOKIE_NAME = "ms_volunteer_session";
const SECRET = process.env.SESSION_SECRET || "mercado-solidario-igreja-local-secret-2026";

export function normalizePhone(raw: string): string {
  return raw.replace(/\D/g, "");
}

export function formatPhone(digits: string): string {
  const clean = normalizePhone(digits);
  if (clean.length === 11) {
    return `(${clean.slice(0, 2)}) ${clean.slice(2, 7)}-${clean.slice(7)}`;
  }
  if (clean.length === 10) {
    return `(${clean.slice(0, 2)}) ${clean.slice(2, 6)}-${clean.slice(6)}`;
  }
  return digits;
}

function signPayload(payloadBase64: string): string {
  return crypto.createHmac("sha256", SECRET).update(payloadBase64).digest("base64url");
}

export function createSessionToken(volunteer: SessionVolunteer): string {
  const payload = Buffer.from(JSON.stringify(volunteer), "utf8").toString("base64url");
  const sig = signPayload(payload);
  return `${payload}.${sig}`;
}

export function verifySessionToken(token: string | undefined): SessionVolunteer | null {
  if (!token || !token.includes(".")) return null;
  const [payload, sig] = token.split(".");
  if (!payload || !sig) return null;
  const expected = signPayload(payload);
  if (sig.length !== expected.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (parsed && typeof parsed.id === "number" && typeof parsed.name === "string") {
      return {
        id: Number(parsed.id),
        name: String(parsed.name),
        phone: String(parsed.phone || ""),
      };
    }
    return null;
  } catch {
    return null;
  }
}

export async function getSessionVolunteer(): Promise<SessionVolunteer | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;
  return verifySessionToken(token);
}

export const SESSION_COOKIE_NAME = COOKIE_NAME;
