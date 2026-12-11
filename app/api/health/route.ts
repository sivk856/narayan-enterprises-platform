import { NextResponse } from "next/server";
import { getPool } from "../../../lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const result = await getPool().query<{
      database_connected: boolean;
      businesses_table: string | null;
      users_table: string | null;
      memberships_table: string | null;
    }>(`
      SELECT
        true AS database_connected,
        to_regclass('public.businesses')::text AS businesses_table,
        to_regclass('public.users')::text AS users_table,
        to_regclass('public.memberships')::text AS memberships_table
    `);

    const row = result.rows[0];
    const schemaReady = Boolean(
      row?.businesses_table && row?.users_table && row?.memberships_table
    );

    return NextResponse.json(
      {
        status: schemaReady ? "ok" : "degraded",
        application: "narayan-enterprises-platform",
        database: schemaReady ? "connected" : "connected_schema_incomplete",
        checkedAt: new Date().toISOString(),
      },
      { status: schemaReady ? 200 : 503, headers: { "Cache-Control": "no-store" } }
    );
  } catch {
    return NextResponse.json(
      {
        status: "unavailable",
        application: "narayan-enterprises-platform",
        database: "unavailable",
        checkedAt: new Date().toISOString(),
      },
      { status: 503, headers: { "Cache-Control": "no-store" } }
    );
  }
}
