import { NextResponse } from "next/server";
export const dynamic = "force-dynamic";
export function GET() {
 const google = [process.env.GOOGLE_CLIENT_ID, process.env.GOOGLE_CLIENT_SECRET, process.env.GOOGLE_REDIRECT_URI].every(value=>Boolean(value?.trim()));
 return NextResponse.json({google},{headers:{"Cache-Control":"no-store"}});
}
