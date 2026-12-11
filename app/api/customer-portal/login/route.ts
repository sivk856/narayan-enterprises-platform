import {NextRequest,NextResponse} from "next/server";
import bcrypt from "bcryptjs";
import {SignJWT} from "jose";
import {getPool} from "../../../../lib/db";
export const runtime="nodejs";
export async function POST(req:NextRequest){
 try{
  const body=await req.json();const identifier=String(body.identifier||"").trim().toLowerCase();const password=String(body.password||"");
  if(identifier.length<3||password.length<1)return NextResponse.json({error:"Enter your registered email/mobile and password."},{status:400});
  const result=await getPool().query(`SELECT a.id,a.business_id,a.customer_id,a.password_hash,a.session_version,c.name,c.email,c.mobile
   FROM customer_accounts a JOIN customers c ON c.id=a.customer_id AND c.business_id=a.business_id
   WHERE a.is_active=true AND (lower(coalesce(c.email,''))=$1 OR (regexp_replace($1,'[^0-9]','','g')<>'' AND regexp_replace(coalesce(c.mobile,''),'[^0-9]','','g')=regexp_replace($1,'[^0-9]','','g')))
   ORDER BY a.created_at DESC LIMIT 2`,[identifier]);
  if(result.rowCount!==1)return NextResponse.json({error:"Account not found or details are ambiguous. Contact the business that issued your portal access."},{status:401});
  const account=result.rows[0];if(!(await bcrypt.compare(password,account.password_hash)))return NextResponse.json({error:"Invalid sign-in details."},{status:401});
  const secret=process.env.JWT_SECRET;if(!secret||secret.length<32)return NextResponse.json({error:"Portal sign-in is not configured."},{status:503});
  const token=await new SignJWT({accountId:account.id,businessId:account.business_id,customerId:account.customer_id,sessionVersion:Number(account.session_version),kind:"customer"}).setProtectedHeader({alg:"HS256"}).setIssuedAt().setExpirationTime("7d").sign(new TextEncoder().encode(secret));
  const res=NextResponse.json({ok:true,customer:{name:account.name,email:account.email}});
  res.cookies.set("ne_customer_session",token,{httpOnly:true,secure:process.env.NODE_ENV==="production",sameSite:"lax",path:"/",maxAge:604800});return res;
 }catch(e){console.error("customer portal login failed",e);return NextResponse.json({error:"Customer portal is temporarily unavailable."},{status:503})}
}
