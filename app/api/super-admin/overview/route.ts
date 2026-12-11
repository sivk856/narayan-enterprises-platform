import {NextRequest,NextResponse} from "next/server";
import {getPool} from "../../../../lib/db";
import {readSession} from "../../../../lib/auth";
export const runtime="nodejs";
export async function GET(req:NextRequest){
 const session=await readSession(req);
 if(!session)return NextResponse.json({error:"Sign in required."},{status:401});
 const allowed=(process.env.SUPER_ADMIN_EMAIL||"").trim().toLowerCase();
 if(!allowed)return NextResponse.json({error:"Super admin is not configured. Set SUPER_ADMIN_EMAIL in the hosting environment."},{status:503});
 try{
  const pool=getPool();
  const identity=await pool.query("SELECT email FROM users WHERE id=$1 AND is_active=true",[session.userId]);
  const email=String(identity.rows[0]?.email||"").toLowerCase();
  if(!email||email!==allowed)return NextResponse.json({error:"Super admin access denied."},{status:403});
  const [summary,tenants,users,activity]=await Promise.all([
   pool.query(`SELECT (SELECT COUNT(*) FROM businesses)::int AS businesses,(SELECT COUNT(*) FROM users WHERE is_active=true)::int AS active_users,(SELECT COUNT(*) FROM memberships)::int AS memberships,(SELECT COUNT(*) FROM customers)::int AS customers,(SELECT COUNT(*) FROM products)::int AS products,(SELECT COUNT(*) FROM invoices)::int AS invoices,(SELECT COUNT(*) FROM event_bookings)::int AS bookings`),
   pool.query(`SELECT b.id,b.name,b.slug,b.created_at,b.account_status,b.subscription_plan,b.suspended_at,b.suspension_reason,
    (SELECT COUNT(*)::int FROM memberships m WHERE m.business_id=b.id) AS members,
    (SELECT COUNT(*)::int FROM customers c WHERE c.business_id=b.id) AS customers,
    (SELECT COUNT(*)::int FROM products p WHERE p.business_id=b.id) AS products
    FROM businesses b ORDER BY b.created_at DESC LIMIT 100`),
   pool.query(`SELECT u.id,u.full_name,u.email,u.mobile,u.is_active,u.created_at,COUNT(DISTINCT m.business_id)::int AS businesses
    FROM users u LEFT JOIN memberships m ON m.user_id=u.id GROUP BY u.id ORDER BY u.created_at DESC LIMIT 100`),
   pool.query(`SELECT a.id,a.action,a.entity_type,a.entity_id,a.created_at,b.name AS business_name,u.full_name AS actor
    FROM audit_logs a JOIN businesses b ON b.id=a.business_id LEFT JOIN users u ON u.id=a.user_id
    ORDER BY a.created_at DESC LIMIT 50`)
  ]);
  return NextResponse.json({summary:summary.rows[0],tenants:tenants.rows,users:users.rows,activity:activity.rows});
 }catch(e){console.error("super admin overview failed",e);return NextResponse.json({error:"Could not load platform overview. Confirm base schema is applied."},{status:503})}
}