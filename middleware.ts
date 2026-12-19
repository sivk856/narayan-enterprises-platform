import { NextRequest, NextResponse } from "next/server";
import { readSession } from "./lib/auth";
export async function middleware(req: NextRequest) {
  const session = await readSession(req);
  if (!session) {
    const res = NextResponse.redirect(new URL("/login", req.url));
    res.headers.set("Cache-Control", "private, no-store");
    return res;
  }
  if (req.nextUrl.pathname === "/business") {
    // Retire the legacy shared-browser localStorage ledger without deleting anyone's data.
    return NextResponse.redirect(new URL("/dashboard", req.url));
  }
  const res = NextResponse.next();
  res.headers.set("Cache-Control", "private, no-store");
  return res;
}
export const config = { matcher: ["/admin/:path*","/business/:path*","/dashboard/:path*","/bookings/:path*","/customers/:path*","/inventory/:path*","/invoices/:path*","/expenses/:path*","/payments/:path*","/purchases/:path*","/refunds/:path*","/reports/:path*","/suppliers/:path*","/staff/:path*","/customer-portal/:path*","/news/:path*","/marketing/:path*","/brand/:path*","/catalog/:path*"] };
