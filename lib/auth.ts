import {jwtVerify,SignJWT} from "jose";
import {NextRequest,NextResponse} from "next/server";
const secret=()=>{const value=process.env.JWT_SECRET;if(!value||value.length<32)throw new Error("JWT_SECRET must be set to a random value of at least 32 characters");return new TextEncoder().encode(value)};
export type Session={userId:string,businessId:string,role:string,fullName:string};
export async function createSession(session:Session){return new SignJWT(session).setProtectedHeader({alg:"HS256"}).setIssuedAt().setExpirationTime("7d").sign(secret())}
export async function readSession(req:NextRequest):Promise<Session|null>{const token=req.cookies.get("ne_session")?.value;if(!token)return null;try{const {payload}=await jwtVerify(token,secret());if(typeof payload.userId!=="string"||typeof payload.businessId!=="string"||typeof payload.role!=="string"||typeof payload.fullName!=="string")return null;return payload as unknown as Session}catch{return null}}
export function setSessionCookie(res:NextResponse,token:string){res.cookies.set("ne_session",token,{httpOnly:true,secure:process.env.NODE_ENV==="production",sameSite:"lax",path:"/",maxAge:60*60*24*7})}
export function clearSessionCookie(res:NextResponse){res.cookies.set("ne_session","",{httpOnly:true,secure:process.env.NODE_ENV==="production",sameSite:"lax",path:"/",maxAge:0})}
