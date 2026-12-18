import {canReadBusinessModule} from "../../../../lib/business-access";
import {NextRequest,NextResponse} from "next/server";
import {getPool} from "../../../../lib/db";
import {readSession} from "../../../../lib/auth";
export const runtime="nodejs";
const statuses=["PENDING","CONFIRMED","COMPLETED","CANCELLED"];
export async function GET(req:NextRequest){
 const session=await readSession(req);if(!session)return NextResponse.json({error:"Sign in required."},{status:401});
 if(!canReadBusinessModule(session.role,"bookings"))return NextResponse.json({error:"Permission denied."},{status:403,headers:{"Cache-Control":"no-store"}});

 try{const r=await getPool().query("SELECT id,customer_name,mobile,event_type,event_date::text,event_time::text,full_address,pincode,services,assigned_staff,quoted_total,advance_paid,status,created_at FROM event_bookings WHERE business_id=$1 ORDER BY event_date DESC,event_time DESC NULLS LAST LIMIT 300",[session.businessId]);return NextResponse.json({bookings:r.rows})}
 catch(e){console.error("booking list failed",e);return NextResponse.json({error:"Could not load bookings. Check database setup."},{status:503})}
}
export async function POST(req:NextRequest){
 const session=await readSession(req);if(!session)return NextResponse.json({error:"Sign in required."},{status:401});
 if(!["OWNER","ADMIN","EMPLOYEE"].includes(session.role))return NextResponse.json({error:"You do not have permission to create bookings."},{status:403});
 let b:any;try{b=await req.json()}catch{return NextResponse.json({error:"Invalid request body."},{status:400})}
 const customer=String(b.customerName||"").trim(),mobile=String(b.mobile||"").replace(/\s+/g,""),event=String(b.eventType||"").trim(),date=String(b.eventDate||""),time=String(b.eventTime||"").trim()||null,address=String(b.fullAddress||"").trim(),pin=String(b.pincode||"").trim(),services=String(b.services||"").trim()||null,staff=String(b.assignedStaff||"").trim()||null,status=String(b.status||"PENDING").toUpperCase(),total=Number(b.quotedTotal||0),advance=Number(b.advancePaid||0);
 if(customer.length<2||!/^\+?[0-9]{10,15}$/.test(mobile)||event.length<2||!/^\d{4}-\d{2}-\d{2}$/.test(date)||!address||!/^[0-9]{6}$/.test(pin)||!statuses.includes(status)||![total,advance].every(Number.isFinite)||total<0||advance<0||advance>total)return NextResponse.json({error:"Please check customer, mobile, event date, address, 6-digit PIN and payment amounts."},{status:400});
 const client=await getPool().connect();
 try{
  await client.query("BEGIN");
  await client.query("SELECT pg_advisory_xact_lock(hashtext($1))",[session.businessId+":"+date+":"+(time||"ALL_DAY")]);
  const clash=await client.query("SELECT id FROM event_bookings WHERE business_id=$1 AND event_date=$2 AND COALESCE(event_time::text,'')=COALESCE($3,'') AND status<>'CANCELLED' LIMIT 1",[session.businessId,date,time]);
  if(clash.rowCount){await client.query("ROLLBACK");return NextResponse.json({error:"This date and time already has an active booking. Choose another slot."},{status:409})}
  const customerId = b.customerId || null;
  if (customerId) {
    const match = await client.query("SELECT id FROM customers WHERE business_id=$1 AND id::text=$2 AND mobile=$3 FOR SHARE",[session.businessId,customerId,mobile]);
    if (!match.rowCount) {
      await client.query("ROLLBACK");
      return NextResponse.json({error:"Select a customer matching the booking mobile."},{status:400});
    }
  }
  const r=await client.query(`INSERT INTO event_bookings(business_id,customer_name,mobile,event_type,event_date,event_time,full_address,pincode,services,assigned_staff,quoted_total,advance_paid,status,customer_id)
  VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14) RETURNING id,customer_name,mobile,event_type,event_date::text,event_time::text,full_address,pincode,services,assigned_staff,quoted_total,advance_paid,status,created_at`,[session.businessId,customer,mobile,event,date,time,address,pin,services,staff,total,advance,status,customerId]);
  await client.query("INSERT INTO audit_logs(business_id,user_id,action,entity_type,entity_id) VALUES($1,$2,'BOOKING_CREATED','EVENT_BOOKING',$3)",[session.businessId,session.userId,r.rows[0].id]);
  await client.query("COMMIT");return NextResponse.json({booking:r.rows[0]},{status:201});
 }catch(e){await client.query("ROLLBACK");console.error("booking create failed",e);return NextResponse.json({error:"Could not save booking."},{status:503})}finally{client.release()}
}
export async function PATCH(req:NextRequest){
 const session=await readSession(req);if(!session)return NextResponse.json({error:"Sign in required."},{status:401});
 if(!["OWNER","ADMIN","EMPLOYEE"].includes(session.role))return NextResponse.json({error:"You do not have permission to update bookings."},{status:403});
 let b:any;try{b=await req.json()}catch{return NextResponse.json({error:"Invalid request body."},{status:400})}
 const id=String(b.id||""),status=String(b.status||"").toUpperCase();if(!id||!statuses.includes(status))return NextResponse.json({error:"Invalid booking or status."},{status:400});
 try{const r=await getPool().query("UPDATE event_bookings SET status=$1 WHERE id=$2 AND business_id=$3 RETURNING id,status",[status,id,session.businessId]);if(!r.rowCount)return NextResponse.json({error:"Booking not found."},{status:404});await getPool().query("INSERT INTO audit_logs(business_id,user_id,action,entity_type,entity_id) VALUES($1,$2,'BOOKING_STATUS_UPDATED','EVENT_BOOKING',$3)",[session.businessId,session.userId,id]);return NextResponse.json({booking:r.rows[0]})}
 catch(e){console.error("booking update failed",e);return NextResponse.json({error:"Could not update booking."},{status:503})}
}