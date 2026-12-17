import {issueProof} from "../../../../../lib/otp-proof";
import {NextRequest,NextResponse} from "next/server";
import {createHmac,timingSafeEqual} from "node:crypto";
import {getPool} from "../../../../../lib/db";
import {createSession,setSessionCookie} from "../../../../../lib/auth";
export const runtime="nodejs";
function hash(code:string,email:string,purpose:string){const secret=process.env.OTP_SECRET;if(!secret||secret.length<32)throw new Error("OTP_SECRET is not configured.");return createHmac("sha256",secret).update(email+":"+purpose+":"+code).digest("hex");}
export async function POST(req:NextRequest){let client;try{
 const body=await req.json();const email=String(body.email||"").trim().toLowerCase();const code=String(body.code||"").trim();const purpose=String(body.purpose||"");
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||!/^[0-9]{6}$/.test(code)||!["SIGNUP","LOGIN","PASSWORD_RESET"].includes(purpose))return NextResponse.json({error:"Enter your email and the 6-digit code."},{status:400});
 const pool=getPool();client=await pool.connect();await client.query("BEGIN");
 const found=await client.query("SELECT id,code_hash,expires_at,attempts FROM email_otp_challenges WHERE email=$1 AND purpose=$2 AND verified_at IS NULL AND consumed_at IS NULL AND expires_at>now() ORDER BY created_at DESC LIMIT 1 FOR UPDATE",[email,purpose]);
 const row=found.rows[0];if(!row||row.attempts>=5){await client.query("ROLLBACK");return NextResponse.json({error:"Code expired or invalid. Request a new code."},{status:400});}
 const expected=hash(code,email,purpose);const a=Buffer.from(expected,"hex"),b=Buffer.from(row.code_hash,"hex");const valid=a.length===b.length&&timingSafeEqual(a,b);
 if(!valid){await client.query("UPDATE email_otp_challenges SET attempts=attempts+1 WHERE id=$1",[row.id]);await client.query("COMMIT");return NextResponse.json({error:"Incorrect code. Please try again."},{status:400});}
 if (purpose !== "LOGIN") {
   const response = NextResponse.json({ok:true,message:"Email verified."});
   const digest = issueProof(response, purpose);
   await client.query("UPDATE email_otp_challenges SET verified_at=now(),code_hash=$2,expires_at=LEAST(expires_at,now()+interval '5 minutes') WHERE id=$1",[row.id,digest]);
   await client.query("COMMIT");
   return response;
 }
 await client.query("UPDATE email_otp_challenges SET verified_at=now(), consumed_at=now() WHERE id=$1",[row.id]);
 const user=await client.query("SELECT u.id,u.full_name,u.session_version,m.business_id,m.role FROM users u JOIN memberships m ON m.user_id=u.id JOIN businesses b ON b.id=m.business_id WHERE lower(u.email)=$1 AND u.is_active=true AND b.account_status='ACTIVE' ORDER BY m.created_at LIMIT 1",[email]);
 if(!user.rowCount){await client.query("ROLLBACK");return NextResponse.json({error:"No active business membership was found."},{status:403});}
 await client.query("COMMIT");const u=user.rows[0];const token=await createSession({userId:u.id,businessId:u.business_id,role:u.role,fullName:u.full_name,sessionVersion:Number(u.session_version)});const res=NextResponse.json({ok:true});setSessionCookie(res,token);return res;
 }catch(e){if(client)await client.query("ROLLBACK").catch(()=>{});console.error("OTP verify failed",e instanceof Error?e.message:"unknown");return NextResponse.json({error:"Verification service is temporarily unavailable."},{status:503});}finally{client?.release();}}
