import { NextRequest, NextResponse } from "next/server";
import { authenticateDemo, createDemoSession, demoDestination, DEMO_COOKIE, DEMO_TTL } from "../../../../lib/demo-session";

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
  // The submitted public credentials determine the role; never trust route/query/form role claims.
  const next = form?.get("next") === "whatsapp" ? "whatsapp" : form?.get("next") === "customer" ? "customer" : "overview";
  const identity=authenticateDemo(form?.get("account"),form?.get("code"));
  if (!identity) return redirect("/demo/sign-in?error=invalid&next="+next);
  try {
    const response = redirect(demoDestination(identity,next));
    response.cookies.set(DEMO_COOKIE, await createDemoSession(identity), { ...cookie, maxAge: DEMO_TTL });
    return response;
  } catch {
    return redirect("/demo/sign-in?error=unavailable&next="+next);
  }
}
