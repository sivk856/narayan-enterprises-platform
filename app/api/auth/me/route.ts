import {NextRequest,NextResponse} from "next/server";
import {readSession} from "../../../../lib/auth";
import {getPool} from "../../../../lib/db";
export const runtime="nodejs";
export async function GET(req:NextRequest){
 const session=await readSession(req);
 if(!session)return NextResponse.json({authenticated:false},{status:401});
 try{
  const allowed=(process.env.SUPER_ADMIN_EMAIL||"").trim().toLowerCase();
  const result=allowed?await getPool().query("SELECT email FROM users WHERE id=$1 AND is_active=true",[session.userId]):null;
  const isSuperAdmin=Boolean(allowed&&String(result?.rows[0]?.email||"").toLowerCase()===allowed);
  return NextResponse.json({authenticated:true,user:{fullName:session.fullName},businessId:session.businessId,role:session.role,isSuperAdmin});
 }catch{return NextResponse.json({error:"Could not verify workspace access."},{status:503})}
}
