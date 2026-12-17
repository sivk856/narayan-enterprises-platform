import {NextRequest,NextResponse} from "next/server";
import {jwtVerify} from "jose";
import {getPool} from "../../../../lib/db";
export const runtime="nodejs";
export async function GET(req:NextRequest){
 try{
  const token=req.cookies.get("ne_customer_session")?.value;const secret=process.env.JWT_SECRET;
  if(!token||!secret||secret.length<32)return NextResponse.json({error:"Customer sign-in required."},{status:401});
  const {payload}=await jwtVerify(token,new TextEncoder().encode(secret),{algorithms:["HS256"],requiredClaims:["iat","exp"]});
  if(payload.kind!=="customer"||typeof payload.accountId!=="string"||typeof payload.businessId!=="string"||typeof payload.customerId!=="string"||!Number.isInteger(payload.sessionVersion))return NextResponse.json({error:"Invalid customer session."},{status:401});
  const r=await getPool().query(`SELECT a.session_version,c.id,c.name,c.mobile,c.email,c.address,b.name AS business_name
   FROM customer_accounts a JOIN customers c ON c.id=a.customer_id AND c.business_id=a.business_id JOIN businesses b ON b.id=a.business_id
   WHERE b.account_status='ACTIVE' AND a.id=$1 AND a.business_id=$2 AND a.customer_id=$3 AND a.is_active=true`,[payload.accountId,payload.businessId,payload.customerId]);
  const row=r.rows[0];if(!row||Number(row.session_version)!==payload.sessionVersion)return NextResponse.json({error:"Customer session expired."},{status:401});
  const [invoices,bookings,tickets]=await Promise.all([
   getPool().query("SELECT id,invoice_number,invoice_date,grand_total,amount_paid,status FROM invoices WHERE business_id=$1 AND customer_id=$2 ORDER BY invoice_date DESC LIMIT 50",[payload.businessId,payload.customerId]),
   getPool().query("SELECT id,event_type,event_date,event_time,status,quoted_total,advance_paid FROM event_bookings WHERE business_id=$1 AND customer_id=$2 ORDER BY event_date DESC LIMIT 50",[payload.businessId,payload.customerId]),
   getPool().query("SELECT id,subject,message,status,created_at FROM customer_support_tickets WHERE business_id=$1 AND customer_id=$2 ORDER BY created_at DESC LIMIT 50",[payload.businessId,payload.customerId])
  ]);
  return NextResponse.json({customer:{name:row.name,mobile:row.mobile,email:row.email,address:row.address},business:{name:row.business_name},invoices:invoices.rows,bookings:bookings.rows,tickets:tickets.rows},{headers:{"Cache-Control":"private, no-store"}});
 }catch{return NextResponse.json({error:"Customer sign-in required."},{status:401})}
}
