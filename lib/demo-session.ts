import { createHmac } from "node:crypto";
import { SignJWT, jwtVerify } from "jose";

export const DEMO_COOKIE = "ne_demo_session";
export const DEMO_TTL = 60 * 60;
export type DemoRole = "admin" | "customer";
export type DemoIdentity = { account: string; role: DemoRole };
const audience = "narayan-synthetic-demo";
// Public credentials exclusively for fictional previews. Never accepted by business authentication.
export const DEMO_ACCOUNTS = [
  {account:"demo-admin",code:"AdminDemo2026",role:"admin"},
  {account:"demo-user",code:"UserDemo2026",role:"customer"},
] as const;
export function authenticateDemo(account: unknown, code: unknown): DemoIdentity | null {
  const match = DEMO_ACCOUNTS.find(a=>a.account===account && a.code===code);
  return match ? {account:match.account,role:match.role} : null;
}
function key() {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 32) throw new Error("Demo session unavailable");
  return createHmac("sha256", secret).update(audience).digest();
}
export async function createDemoSession(identity: DemoIdentity) {
  if (!DEMO_ACCOUNTS.some(a=>a.account===identity.account&&a.role===identity.role)) throw new Error("Invalid demo identity");
  return new SignJWT({scope:"synthetic-only",demoRole:identity.role}).setSubject(identity.account)
    .setProtectedHeader({alg:"HS256"}).setAudience(audience).setIssuer(audience).setIssuedAt().setExpirationTime("1h").sign(key());
}
export async function verifyDemoSession(token?: string): Promise<DemoIdentity | null> {
  if (!token) return null;
  try {
    const {payload} = await jwtVerify(token,key(),{algorithms:["HS256"],audience,issuer:audience,maxTokenAge:DEMO_TTL});
    const account=DEMO_ACCOUNTS.find(a=>a.account===payload.sub && a.role===payload.demoRole);
    return account && payload.scope==="synthetic-only" ? {account:account.account,role:account.role} : null;
  } catch { return null; }
}
export function demoDestination(identity: DemoIdentity, next: unknown) {
  return identity.role==="customer"?"/demo/customer":next==="whatsapp"?"/demo/whatsapp":"/demo";
}
