import {NextRequest,NextResponse} from "next/server";
import bcrypt from "bcryptjs";
import {getPool} from "../../../../../../lib/db";
import {readSession} from "../../../../../../lib/auth";
export const runtime="nodejs";
export async function POST(req:NextRequest,{params}:{params:Promise<{id:string}>}){
 const session=await readSession(req);if(!session)return NextResponse.json({error:"Sign in required."},{status:401});
 if(!["OWNER","ADMIN"].includes(session.role))return NextResponse.json({error:"Only business owners or admins can activate customer portal access."},{status:403});
 try{
  const {id}=await params;const body=await req.json();const password=String(body.password||"");
  if(password.length<10||password.length>72)return NextResponse.json({error:"Set a temporary password between 10 and 72 characters."},{status:400});
  const pool=getPool();const customer=await pool.query("SELECT id,email,mobile FROM customers WHERE id=$1 AND business_id=$2",[id,session.businessId]);
  if(!customer.rowCount)return NextResponse.json({error:"Customer not found in this business."},{status:404});
  if(!customer.rows[0].email&&!customer.rows[0].mobile)return NextResponse.json({error:"Add an email or mobile number to the customer record first."},{status:400});
  const hash=await bcrypt.hash(password,12);
  const result=await pool.query(`INSERT INTO customer_accounts(business_id,customer_id,password_hash) VALUES($1,$2,$3)
   ON CONFLICT(business_id,customer_id) DO UPDATE SET password_hash=EXCLUDED.password_hash,is_active=true,session_version=customer_accounts.session_version+1,updated_at=now()
   RETURNING id`,[session.businessId,id,hash]);
  await pool.query("INSERT INTO audit_logs(business_id,user_id,action,entity_type,entity_id) VALUES($1,$2,'CUSTOMER_PORTAL_ACTIVATED','CUSTOMER',$3)",[session.businessId,session.userId,id]);
  return NextResponse.json({ok:true,accountId:result.rows[0].id,message:"Customer portal activated. Share the temporary password securely and ask the customer to change it after sign-in."},{status:201});
 }catch(e){console.error("customer portal activation failed",e);return NextResponse.json({error:"Could not activate customer portal. Apply migration 009 first."},{status:503})}
}
