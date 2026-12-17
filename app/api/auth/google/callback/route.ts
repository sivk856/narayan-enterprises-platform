import {NextRequest,NextResponse} from "next/server";
import {createRemoteJWKSet,jwtVerify} from "jose";
import {getPool} from "../../../../../lib/db";
import {createSession,setSessionCookie} from "../../../../../lib/auth";
export const runtime="nodejs";
const keys=createRemoteJWKSet(new URL("https://www.googleapis.com/oauth2/v3/certs"));
export async function GET(req:NextRequest){try{const url=new URL(req.url);const code=url.searchParams.get("code");const state=url.searchParams.get("state");const savedState=req.cookies.get("google_oauth_state")?.value;const nonce=req.cookies.get("google_oauth_nonce")?.value;if(!code||!state||!savedState||state!==savedState||!nonce)return NextResponse.redirect(new URL("/login?error=google_auth_failed",req.url));
 const tokenRes=await fetch("https://oauth2.googleapis.com/token",{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:new URLSearchParams({code,client_id:process.env.GOOGLE_CLIENT_ID||"",client_secret:process.env.GOOGLE_CLIENT_SECRET||"",redirect_uri:process.env.GOOGLE_REDIRECT_URI||"",grant_type:"authorization_code"})});
 if(!tokenRes.ok)throw new Error("Google token exchange failed");const tokens=await tokenRes.json();if(typeof tokens.id_token!=="string")throw new Error("Google did not return an ID token");
 const verified=await jwtVerify(tokens.id_token,keys,{issuer:["https://accounts.google.com","accounts.google.com"],audience:process.env.GOOGLE_CLIENT_ID});const p=verified.payload;
 if(p.nonce!==nonce||p.email_verified!==true||typeof p.email!=="string"||typeof p.sub!=="string")throw new Error("Google identity is not verified");
 const pool=getPool();const user=await pool.query("SELECT u.id,u.full_name,u.session_version,m.business_id,m.role FROM users u JOIN memberships m ON m.user_id=u.id JOIN businesses b ON b.id=m.business_id WHERE lower(u.email)=lower($1) AND u.is_active=true AND b.account_status='ACTIVE' ORDER BY m.created_at LIMIT 1",[p.email]);
 const response=NextResponse.redirect(new URL(user.rowCount?"/dashboard":"/signup?google_account=verified",req.url));
 for(const name of ["google_oauth_state","google_oauth_nonce"])response.cookies.set(name,"",{httpOnly:true,secure:process.env.NODE_ENV==="production",sameSite:"lax",path:"/",maxAge:0});
 if(!user.rowCount)return response;
 const u=user.rows[0];const session=await createSession({userId:u.id,businessId:u.business_id,role:u.role,fullName:u.full_name,sessionVersion:Number(u.session_version)});setSessionCookie(response,session);return response;
 }catch(e){console.error("Google OAuth callback failed",e instanceof Error?e.message:"unknown");return NextResponse.redirect(new URL("/login?error=google_auth_failed",req.url));}}
