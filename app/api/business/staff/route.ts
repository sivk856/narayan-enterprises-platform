import {NextRequest,NextResponse} from "next/server";
import {readSession} from "../../../../lib/auth";
import {getPool} from "../../../../lib/db";

export const runtime = "nodejs";
const noStore = {"Cache-Control":"no-store"};
const fail = (error:string,status:number)=>NextResponse.json({error},{status,headers:noStore});

export async function GET(req:NextRequest) {
  const session = await readSession(req);
  if (!session) return fail("Sign in required.",401);
  if (!["OWNER","ADMIN"].includes(session.role)) return fail("Permission denied.",403);
  try {
    const result = await getPool().query(
      "SELECT m.id,m.role,u.full_name,u.email,u.is_active,m.user_id=$2 AS is_self FROM memberships m JOIN users u ON u.id=m.user_id WHERE m.business_id=$1 ORDER BY m.created_at,m.id",
      [session.businessId,session.userId]
    );
    return NextResponse.json({members:result.rows,canEdit:session.role==="OWNER"},{headers:noStore});
  } catch {
    return fail("Could not load staff.",503);
  }
}

// Only an active owner may change another member's non-owner role.
// Serialize with other membership changes by locking both rows.
export async function PATCH(req:NextRequest) {
  const session = await readSession(req);
  if (!session) return fail("Sign in required.",401);
  if (session.role !== "OWNER") return fail("Only owners can change staff roles.",403);
  let body: unknown;
  try { body = await req.json(); } catch { return fail("Invalid request.",400); }
  if (!body || typeof body !== "object") return fail("Invalid request.",400);
  const {membershipId,role} = body as Record<string,unknown>;
  if (typeof membershipId !== "string" || !/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(membershipId) ||
      typeof role !== "string" || !["ADMIN","EMPLOYEE","CASHIER"].includes(role)) return fail("Choose an eligible staff member and role.",400);
  const client = await getPool().connect().catch(()=>null);
  if (!client) return fail("Could not update staff.",503);
  try {
    await client.query("BEGIN");
    const owner = await client.query(
      "SELECT m.id FROM memberships m JOIN users u ON u.id=m.user_id JOIN businesses b ON b.id=m.business_id WHERE m.business_id=$1 AND m.user_id=$2 AND m.role='OWNER' AND u.is_active AND u.session_version=$3 AND b.account_status='ACTIVE' FOR UPDATE OF m,u,b",
      [session.businessId,session.userId,session.sessionVersion]
    );
    if (!owner.rowCount) { await client.query("ROLLBACK"); return fail("Owner access changed. Sign in again.",403); }
    const target = await client.query(
      "SELECT id,user_id,role FROM memberships WHERE id=$1 AND business_id=$2 FOR UPDATE",
      [membershipId,session.businessId]
    );
    const row = target.rows[0];
    if (!row) { await client.query("ROLLBACK"); return fail("Staff membership not found.",404); }
    if (row.role==="OWNER" || row.user_id===session.userId) { await client.query("ROLLBACK"); return fail("Owner roles cannot be changed here.",403); }
    if (row.role!==role) {
      await client.query("UPDATE memberships SET role=$1 WHERE id=$2 AND business_id=$3",[role,membershipId,session.businessId]);
      await client.query("INSERT INTO audit_logs(business_id,user_id,action,entity_type,entity_id,metadata) VALUES($1,$2,'STAFF_ROLE_CHANGED','MEMBERSHIP',$3,$4)",
        [session.businessId,session.userId,membershipId,JSON.stringify({from:row.role,to:role})]);
    }
    await client.query("COMMIT");
    return NextResponse.json({ok:true,role},{headers:noStore});
  } catch {
    await client.query("ROLLBACK").catch(()=>{});
    return fail("Could not update staff.",503);
  } finally {
    client.release();
  }
}
