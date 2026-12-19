import { NextRequest, NextResponse } from "next/server";
import { createDemoSession, DEMO_COOKIE, DEMO_TTL } from "../../../../lib/demo-session";

export const runtime = "nodejs";
function redirect(path: string) {
  return new NextResponse(null, { status: 303, headers: { Location: path, "Cache-Control": "no-store" } });
}
export async function POST(req: NextRequest) {
  // Browser form submissions must originate from this site. No query-driven redirects.
  const origin = req.headers.get("origin");
  let sameOrigin = false;
  try {
    const url = new URL(origin || "");
    const loopback = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
    sameOrigin = url.host === req.headers.get("host") && (url.protocol === "https:" || (url.protocol === "http:" && loopback));
  } catch {}
  if (!sameOrigin) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403, headers: { "Cache-Control": "no-store" } });
  }
  const form = await req.formData().catch(() => null);
  const cookie = { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax" as const, path: "/" };
  if (form?.get("action") === "logout") {
    const response = redirect("/demo/sign-in");
    response.cookies.set(DEMO_COOKIE, "", { ...cookie, maxAge: 0 });
    return response;
  }
  // Public sample identity: never accepted by real business authentication.
  const next = form?.get("next") === "whatsapp" ? "/demo/whatsapp" : "/demo";
  if (form?.get("account") !== "sample" || form.get("code") !== "demo") {
    return redirect("/demo/sign-in?error=invalid" + (next.endsWith("whatsapp") ? "&next=whatsapp" : ""));
  }
  try {
    const response = redirect(next);
    response.cookies.set(DEMO_COOKIE, await createDemoSession(), { ...cookie, maxAge: DEMO_TTL });
    return response;
  } catch {
    return redirect("/demo/sign-in?error=unavailable" + (next.endsWith("whatsapp") ? "&next=whatsapp" : ""));
  }
}
