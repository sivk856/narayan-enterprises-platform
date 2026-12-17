import {jwtVerify,SignJWT} from "jose";
import {NextRequest,NextResponse} from "next/server";
import {getPool} from "./db";

const secret=()=>{const value=process.env.JWT_SECRET;if(!value||value.length<32)throw new Error("JWT_SECRET must be set to a random value of at least 32 characters");return new TextEncoder().encode(value)};
export type Session={userId:string,businessId:string,role:string,fullName:string,sessionVersion?:number};
export async function createSession(session:Session){return new SignJWT({...session,sessionVersion:session.sessionVersion??0}).setProtectedHeader({alg:"HS256"}).setIssuedAt().setExpirationTime("7d").sign(secret())}

/**
 * Treat the JWT as an identity proof only. Account status, membership and role
 * are re-read on every request so disabling a user or changing their role takes
 * effect immediately. session_version revokes every previously issued token.
 */
export async function readSession(req:NextRequest):Promise<Session|null>{
 const token=req.cookies.get("ne_session")?.value;
 if(!token)return null;
 try{
  const {payload}=await jwtVerify(token,secret(),{algorithms:["HS256"],requiredClaims:["exp","iat"]});
  if(typeof payload.userId!=="string"||typeof payload.businessId!=="string"||typeof payload.fullName!=="string"||!Number.isInteger(payload.sessionVersion))return null;
  const result=await getPool().query(
   `SELECT u.id,u.full_name,u.session_version,m.business_id,m.role
    FROM users u JOIN memberships m ON m.user_id=u.id
    JOIN businesses b ON b.id=m.business_id
    WHERE b.account_status='ACTIVE' AND u.id=$1 AND m.business_id=$2 AND u.is_active=true LIMIT 1`,
   [payload.userId,payload.businessId]
  );
  const row=result.rows[0];
  if(!row||Number(row.session_version)!==payload.sessionVersion)return null;
  return {userId:row.id,businessId:row.business_id,role:row.role,fullName:row.full_name,sessionVersion:Number(row.session_version)};
 }catch{return null}
}
export function setSessionCookie(res:NextResponse,token:string){res.cookies.set("ne_session",token,{httpOnly:true,secure:process.env.NODE_ENV==="production",sameSite:"lax",path:"/",maxAge:60*60*24*7})}
export function clearSessionCookie(res:NextResponse){res.cookies.set("ne_session","",{httpOnly:true,secure:process.env.NODE_ENV==="production",sameSite:"lax",path:"/",maxAge:0})}
