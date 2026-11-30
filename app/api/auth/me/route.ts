import {NextRequest,NextResponse} from "next/server";
import {readSession} from "../../../../lib/auth";
export async function GET(req:NextRequest){const session=await readSession(req);if(!session)return NextResponse.json({authenticated:false},{status:401});return NextResponse.json({authenticated:true,user:{fullName:session.fullName},businessId:session.businessId,role:session.role})}
