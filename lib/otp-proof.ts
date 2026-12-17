import {createHash, randomBytes} from "node:crypto";
import type {NextRequest, NextResponse} from "next/server";

export function proofHash(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

export function issueProof(response: NextResponse, purpose: string) {
  const value = randomBytes(32).toString("hex");
  response.cookies.set("ne_proof_" + purpose, value, {
    httpOnly: true, sameSite: "strict", secure: process.env.NODE_ENV === "production",
    path: "/api/auth", maxAge: 300
  });
  return proofHash(value);
}

export function readProof(request: NextRequest, purpose: string) {
  const value = request.cookies.get("ne_proof_" + purpose)?.value;
  return value && /^[a-f0-9]{64}$/.test(value) ? proofHash(value) : null;
}
