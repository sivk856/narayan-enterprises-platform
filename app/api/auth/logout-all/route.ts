import {NextRequest,NextResponse} from "next/server";
import {clearSessionCookie,readSession} from "../../../../lib/auth";
import {getPool} from "../../../../lib/db";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const session = await readSession(req);
  if (!session) return NextResponse.json({error:"Sign in required."},{status:401});
  const client = await getPool().connect().catch(()=>null);
  if (!client) return NextResponse.json({error:"Could not revoke sessions."},{status:503});
  try {
    await client.query("BEGIN");
    const changed = await client.query(
      "UPDATE users SET session_version=session_version+1 WHERE id=$1 AND is_active=true AND session_version=$2 RETURNING id",
      [session.userId,session.sessionVersion]
    );
    if (!changed.rowCount) {
      await client.query("ROLLBACK");
      return NextResponse.json({error:"Session already expired."},{status:401});
    }
    await client.query(
      "INSERT INTO audit_logs(business_id,user_id,action,entity_type,entity_id) VALUES($1,$2,'SESSIONS_REVOKED','USER',$2::uuid::text)",
      [session.businessId,session.userId]
    );
    await client.query("COMMIT");
    const response = NextResponse.json({ok:true},{headers:{"Cache-Control":"no-store"}});
    clearSessionCookie(response);
    return response;
  } catch {
    await client.query("ROLLBACK").catch(()=>{});
    return NextResponse.json({error:"Could not revoke sessions. Try again."},{status:503});
  } finally {
    client.release();
  }
}
