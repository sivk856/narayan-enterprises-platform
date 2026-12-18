import {NextRequest,NextResponse} from "next/server";
import bcrypt from "bcryptjs";
import {getPool} from "../../../../lib/db";
import {createSession,setSessionCookie} from "../../../../lib/auth";
export const runtime="nodejs";
function requestIp(req:NextRequest){const forwarded=req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();return (forwarded||req.headers.get("x-real-ip")||"unknown").slice(0,64);}
export async function POST(req:NextRequest){try{
 const body=await req.json();const identity=String(body.identity||"").trim().toLowerCase();const password=String(body.password||"");
 if(!identity||!password||identity.length>254||password.length>72)return NextResponse.json({error:"Enter your email/mobile and password."},{status:400});
 const pool=getPool(),ip=requestIp(req);
 const attempts=await pool.query("SELECT attempts,locked_until FROM auth_login_attempts WHERE identity=$1 AND ip_address=$2",[identity,ip]);
 if(attempts.rows[0]?.locked_until&&new Date(attempts.rows[0].locked_until)>new Date())return NextResponse.json({error:"Too many failed attempts. Please wait 15 minutes before trying again."},{status:429});
 const result=await pool.query("SELECT u.id,u.full_name,u.password_hash,u.session_version,m.business_id,m.role FROM users u JOIN memberships m ON m.user_id=u.id JOIN businesses b ON b.id=m.business_id WHERE (lower(coalesce(u.email,''))=$1 OR u.mobile=$2) AND u.is_active=true AND b.account_status='ACTIVE' ORDER BY m.created_at ASC LIMIT 1",[identity,identity]);
 const row=result.rows[0];
 if(!row||!(await bcrypt.compare(password,row.password_hash))){
  await pool.query(`INSERT INTO auth_login_attempts(identity,ip_address,attempts,window_started_at,locked_until)
   VALUES($1,$2,1,now(),NULL)
   ON CONFLICT(identity,ip_address) DO UPDATE SET
    attempts=CASE WHEN auth_login_attempts.window_started_at<now()-interval '15 minutes' THEN 1 ELSE auth_login_attempts.attempts+1 END,
    window_started_at=CASE WHEN auth_login_attempts.window_started_at<now()-interval '15 minutes' THEN now() ELSE auth_login_attempts.window_started_at END,
    locked_until=CASE WHEN (CASE WHEN auth_login_attempts.window_started_at<now()-interval '15 minutes' THEN 1 ELSE auth_login_attempts.attempts+1 END)>=10 THEN now()+interval '15 minutes' ELSE NULL END`,
   [identity,ip]);
  return NextResponse.json({error:"Invalid login details."},{status:401});
 }
 await pool.query("DELETE FROM auth_login_attempts WHERE identity=$1 AND ip_address=$2",[identity,ip]);
 const token=await createSession({userId:row.id,businessId:row.business_id,role:row.role,fullName:row.full_name,sessionVersion:Number(row.session_version)});
 const res=NextResponse.json({ok:true,user:{fullName:row.full_name},role:row.role});setSessionCookie(res,token);return res;
 }catch(e){const msg=e instanceof Error?e.message:"Login failed";console.error("login failed",msg);return NextResponse.json({error:msg.includes("DATABASE_URL")||msg.includes("JWT_SECRET")?msg:"Login service is temporarily unavailable."},{status:503})}}
