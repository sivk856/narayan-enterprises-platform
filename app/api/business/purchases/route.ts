import {canReadBusinessModule} from "../../../../lib/business-access";
import { NextRequest, NextResponse } from "next/server";
import { getPool } from "../../../../lib/db";
import { readSession } from "../../../../lib/auth";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const session = await readSession(req);
  if (!session) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
 if(!canReadBusinessModule(session.role,"purchases"))return NextResponse.json({error:"Permission denied."},{status:403,headers:{"Cache-Control":"no-store"}});

  try {
    const result = await getPool().query(
      `SELECT p.id,p.purchase_number,p.purchase_date,p.subtotal,p.tax_total,p.grand_total,p.notes,p.created_at,s.name AS supplier_name
       FROM purchases p LEFT JOIN suppliers s ON s.id=p.supplier_id AND s.business_id=p.business_id
       WHERE p.business_id=$1 ORDER BY p.created_at DESC LIMIT 200`,
      [session.businessId]
    );
    return NextResponse.json({ purchases: result.rows });
  } catch (error) {
    console.error("purchase list failed", error);
    return NextResponse.json({ error: "Could not load purchases." }, { status: 503 });
  }
}

export async function POST(req: NextRequest) {
  const session = await readSession(req);
  if (!session) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  if (!["OWNER","ADMIN","EMPLOYEE"].includes(session.role)) return NextResponse.json({ error: "Permission denied." }, { status: 403 });
  const client = await getPool().connect();
  try {
    const body = await req.json();
    const supplierId = typeof body.supplierId === "string" && body.supplierId ? body.supplierId : null;
    const items = body.items as Array<{productId:string;quantity:number;unitCost:number;taxRate?:number}>;
    const notes = String(body.notes || "").trim() || null;
    if (!Array.isArray(items) || items.length < 1 || items.length > 100) return NextResponse.json({ error: "Add between 1 and 100 purchase items." }, { status: 400 });
    const normalized = items.map(x=>({productId:String(x.productId||""),quantity:Number(x.quantity),unitCost:Number(x.unitCost),taxRate:Number(x.taxRate??0)}));
    if (normalized.some(x=>!x.productId||!Number.isFinite(x.quantity)||x.quantity<=0||!Number.isFinite(x.unitCost)||x.unitCost<0||!Number.isFinite(x.taxRate)||x.taxRate<0||x.taxRate>100)) return NextResponse.json({error:"Select valid products, quantities, costs and tax rates."},{status:400});
    await client.query("BEGIN");
    if (supplierId) {
      const supplier=await client.query("SELECT id FROM suppliers WHERE id=$1 AND business_id=$2",[supplierId,session.businessId]);
      if (!supplier.rowCount) throw new Error("Supplier not found in this business.");
    }
    let subtotal=0,taxTotal=0;
    const prepared=[];
    for(const item of normalized){
      const p=await client.query("SELECT id,name FROM products WHERE id=$1 AND business_id=$2 AND is_active=true FOR UPDATE",[item.productId,session.businessId]);
      if(!p.rowCount)throw new Error("A selected product is unavailable in this business.");
      const base=Math.round(item.quantity*item.unitCost*100)/100;
      const tax=Math.round(base*item.taxRate)/100;
      subtotal=Math.round((subtotal+base)*100)/100;taxTotal=Math.round((taxTotal+tax)*100)/100;
      prepared.push({...item,name:p.rows[0].name,lineTotal:Math.round((base+tax)*100)/100});
    }
    const grandTotal=Math.round((subtotal+taxTotal)*100)/100;
    const purchaseNumber=`PUR-${new Date().toISOString().slice(0,10).replace(/-/g,"")}-${crypto.randomUUID().slice(0,8).toUpperCase()}`;
    const purchase=await client.query(
      "INSERT INTO purchases(business_id,supplier_id,purchase_number,subtotal,tax_total,grand_total,notes) VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING id,purchase_number,purchase_date,subtotal,tax_total,grand_total",
      [session.businessId,supplierId,purchaseNumber,subtotal,taxTotal,grandTotal,notes]
    );
    for(const item of prepared){
      await client.query(
        "INSERT INTO purchase_items(business_id,purchase_id,product_id,quantity,unit_cost,tax_rate,line_total) VALUES($1,$2,$3,$4,$5,$6,$7)",
        [session.businessId,purchase.rows[0].id,item.productId,item.quantity,item.unitCost,item.taxRate,item.lineTotal]
      );
      await client.query(
        "UPDATE products SET stock_quantity=stock_quantity+$1,purchase_price=$2 WHERE id=$3 AND business_id=$4",
        [item.quantity,item.unitCost,item.productId,session.businessId]
      );
    }
    await client.query(
      "INSERT INTO audit_logs(business_id,user_id,action,entity_type,entity_id,metadata) VALUES($1,$2,'PURCHASE_CREATED','PURCHASE',$3,$4)",
      [session.businessId,session.userId,purchase.rows[0].id,JSON.stringify({purchaseNumber,itemCount:prepared.length,grandTotal})]
    );
    await client.query("COMMIT");
    return NextResponse.json({purchase:purchase.rows[0]},{status:201});
  }catch(error){
    await client.query("ROLLBACK").catch(()=>{});
    const message=error instanceof Error?error.message:"Purchase failed.";
    const bad=/Supplier not found|unavailable in this business/.test(message);
    console.error("purchase create failed",message);
    return NextResponse.json({error:bad?message:"Could not save purchase. Check database setup and item details."},{status:bad?400:503});
  }finally{client.release();}
}
