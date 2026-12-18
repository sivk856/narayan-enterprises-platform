import {canReadBusinessModule} from "../../../../../lib/business-access";
import { NextRequest, NextResponse } from "next/server";
import { getPool } from "../../../../../lib/db";
import { readSession } from "../../../../../lib/auth";
export const runtime="nodejs";
export async function GET(req:NextRequest,{params}:{params:Promise<{id:string}>}){
 const session=await readSession(req);if(!session)return NextResponse.json({error:"Sign in required."},{status:401});
 if(!canReadBusinessModule(session.role,"invoices"))return NextResponse.json({error:"Permission denied."},{status:403,headers:{"Cache-Control":"no-store"}});

 const {id}=await params;
 try{
  const inv=await getPool().query(
   `SELECT i.id,i.invoice_number,i.invoice_date,i.invoice_type,i.subtotal,i.discount_total,i.tax_total,i.grand_total,i.amount_paid,i.status,
    b.name AS business_name,b.phone AS business_phone,b.email AS business_email,b.address AS business_address,b.gstin,
    c.name AS customer_name,c.mobile AS customer_mobile,c.address AS customer_address
    FROM invoices i JOIN businesses b ON b.id=i.business_id
    LEFT JOIN customers c ON c.id=i.customer_id AND c.business_id=i.business_id
    WHERE i.id=$1 AND i.business_id=$2`,[id,session.businessId]);
  if(!inv.rowCount)return NextResponse.json({error:"Invoice not found."},{status:404});
  const items=await getPool().query("SELECT id,product_id,description,quantity,unit_price,tax_rate,line_total FROM invoice_items WHERE invoice_id=$1 AND business_id=$2 ORDER BY id",[id,session.businessId]);
  return NextResponse.json({invoice:inv.rows[0],items:items.rows});
 }catch(e){console.error("invoice detail failed",e);return NextResponse.json({error:"Could not load invoice details."},{status:503})}
}
