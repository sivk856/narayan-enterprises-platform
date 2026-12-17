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
      otp_table: string | null;
      login_attempts_table: string | null;
      session_version_ready: boolean;
      tenant_ready: boolean;
    }>(`
      SELECT
        true AS database_connected,
        (to_regclass('public.customer_accounts') IS NOT NULL AND
         EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='event_bookings' AND column_name='customer_id') AND
         to_regclass('public.customer_support_tickets') IS NOT NULL AND
         EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='businesses' AND column_name='account_status')) AS tenant_ready,
        to_regclass('public.businesses')::text AS businesses_table,
        to_regclass('public.users')::text AS users_table,
        to_regclass('public.memberships')::text AS memberships_table,
        to_regclass('public.email_otp_challenges')::text AS otp_table,
        to_regclass('public.auth_login_attempts')::text AS login_attempts_table,
        EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'users' AND column_name = 'session_version') AS session_version_ready
    `);

    const row = result.rows[0];
    const schemaReady = Boolean(
      row?.tenant_ready && row?.businesses_table && row?.users_table && row?.memberships_table &&
      row?.otp_table && row?.login_attempts_table && row?.session_version_ready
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
