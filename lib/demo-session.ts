import { createHmac } from "node:crypto";
import { SignJWT, jwtVerify } from "jose";

export const DEMO_COOKIE = "ne_demo_session";
export const DEMO_TTL = 60 * 60;
const audience = "narayan-synthetic-demo";
function key() {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 32) throw new Error("Demo session unavailable");
  // Domain-separated key: a demo cookie can never be a business session.
  return createHmac("sha256", secret).update(audience).digest();
}
export async function createDemoSession() {
  return new SignJWT({ scope: "synthetic-only" }).setProtectedHeader({ alg: "HS256" })
    .setAudience(audience).setIssuer(audience).setIssuedAt().setExpirationTime("1h").sign(key());
}
export async function verifyDemoSession(token?: string) {
  if (!token) return false;
  try {
    const { payload } = await jwtVerify(token, key(), { algorithms: ["HS256"], audience, issuer: audience, maxTokenAge: DEMO_TTL });
    return payload.scope === "synthetic-only";
  } catch { return false; }
}
