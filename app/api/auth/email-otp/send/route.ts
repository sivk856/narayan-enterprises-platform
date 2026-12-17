import {NextRequest,NextResponse} from "next/server";
import {createHmac,randomInt} from "node:crypto";
import {getPool} from "../../../../../lib/db";
import {sendEmailOtp} from "../../../../../lib/email";
export const runtime="nodejs";
function hash(code:string,email:string,purpose:string){const secret=process.env.OTP_SECRET;if(!secret||secret.length<32)throw new Error("OTP_SECRET must be configured with at least 32 characters.");return createHmac("sha256",secret).update(email+":"+purpose+":"+code).digest("hex");}
export async function POST(req:NextRequest){try{
 const body=await req.json();const email=String(body.email||"").trim().toLowerCase();const purpose=String(body.purpose||"");
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||!["SIGNUP","LOGIN","PASSWORD_RESET"].includes(purpose))return NextResponse.json({error:"Enter a valid email and OTP purpose."},{status:400});
 const pool=getPool();const recent=await pool.query("SELECT count(*)::int AS count FROM email_otp_challenges WHERE email=$1 AND purpose=$2 AND created_at>now()-interval '15 minutes'",[email,purpose]);
 if(recent.rows[0].count>=3)return NextResponse.json({error:"Too many codes requested. Please wait 15 minutes."},{status:429});
 if(purpose==="LOGIN"||purpose==="PASSWORD_RESET"){const user=await pool.query("SELECT id FROM users WHERE lower(email)=$1 AND is_active=true",[email]);if(!user.rowCount)return NextResponse.json({ok:true,message:"If an eligible account exists, a verification code will be sent."});}
 const code=String(randomInt(0,1000000)).padStart(6,"0");await pool.query("INSERT INTO email_otp_challenges(email,purpose,code_hash,expires_at) VALUES($1,$2,$3,now()+interval '10 minutes')",[email,purpose,hash(code,email,purpose)]);
 try { await sendEmailOtp(email,code,purpose as "SIGNUP"|"LOGIN"|"PASSWORD_RESET"); } catch (deliveryError) { await pool.query("UPDATE email_otp_challenges SET consumed_at=now() WHERE email=$1 AND purpose=$2 AND code_hash=$3 AND consumed_at IS NULL",[email,purpose,hash(code,email,purpose)]).catch(()=>{}); throw deliveryError; }
 return NextResponse.json({ok:true,message:"A verification code has been sent. It expires in 10 minutes."});
 }catch(e){console.error("OTP send failed",e instanceof Error?e.message:"unknown");return NextResponse.json({error:"Unable to send the verification email. Check email service configuration."},{status:503});}}
