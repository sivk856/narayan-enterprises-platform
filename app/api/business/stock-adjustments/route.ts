import {canReadBusinessModule} from "../../../../lib/business-access";
import {NextRequest,NextResponse} from "next/server";
import {getPool} from "../../../../lib/db";
import {readSession} from "../../../../lib/auth";
export const runtime="nodejs";

export async function GET(req:NextRequest){
  const session=await readSession(req);
  if(!session)return NextResponse.json({error:"Sign in required."},{status:401});
 if(!canReadBusinessModule(session.role,"stock-adjustments"))return NextResponse.json({error:"Permission denied."},{status:403,headers:{"Cache-Control":"no-store"}});

  try{
    const result=await getPool().query(
      `SELECT a.id,a.product_id,p.name AS product_name,a.adjustment_type,a.quantity,a.reason,a.stock_before,a.stock_after,a.created_at
       FROM stock_adjustments a JOIN products p ON p.id=a.product_id AND p.business_id=a.business_id
       WHERE a.business_id=$1 ORDER BY a.created_at DESC LIMIT 100`,
      [session.businessId]
    );
    return NextResponse.json({adjustments:result.rows});
  }catch(e){
    console.error("stock adjustment history failed",e);
    return NextResponse.json({error:"Could not load stock adjustment history. Apply migration 005 first."},{status:503});
  }
}

export async function POST(req:NextRequest){
  const session=await readSession(req);
  if(!session)return NextResponse.json({error:"Sign in required."},{status:401});
  if(!["OWNER","ADMIN"].includes(session.role))return NextResponse.json({error:"Only owner/admin can adjust stock."},{status:403});
  let body:any;
  try{body=await req.json()}catch{return NextResponse.json({error:"Invalid request body."},{status:400})}
  const productId=String(body.productId||"");
  const type=String(body.adjustmentType||"");
  const quantity=Number(body.quantity);
  const reason=String(body.reason||"").trim();
  if(!productId||!["INCREASE","DECREASE"].includes(type)||!Number.isFinite(quantity)||quantity<=0||quantity>100000000||reason.length<3||reason.length>300)
    return NextResponse.json({error:"Select a product, valid adjustment, quantity and reason (3–300 characters)."}, {status:400});
  const client=await getPool().connect();
  try{
    await client.query("BEGIN");
    const found=await client.query(
      "SELECT id,stock_quantity FROM products WHERE id=$1 AND business_id=$2 AND is_active=true FOR UPDATE",
      [productId,session.businessId]
    );
    if(!found.rowCount){await client.query("ROLLBACK");return NextResponse.json({error:"Product not found."},{status:404})}
    const before=Number(found.rows[0].stock_quantity);
    const after=type==="INCREASE"?before+quantity:before-quantity;
    if(after<0){await client.query("ROLLBACK");return NextResponse.json({error:"Stock cannot become negative."},{status:400})}
    await client.query("UPDATE products SET stock_quantity=$1 WHERE id=$2 AND business_id=$3",[after,productId,session.businessId]);
    const saved=await client.query(
      `INSERT INTO stock_adjustments(business_id,product_id,user_id,adjustment_type,quantity,reason,stock_before,stock_after)
       VALUES($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id,product_id,adjustment_type,quantity,reason,stock_before,stock_after,created_at`,
      [session.businessId,productId,session.userId,type,quantity,reason,before,after]
    );
    await client.query(
      "INSERT INTO audit_logs(business_id,user_id,action,entity_type,entity_id,metadata) VALUES($1,$2,'STOCK_ADJUSTED','PRODUCT',$3,$4::jsonb)",
      [session.businessId,session.userId,productId,JSON.stringify({type,quantity,reason,before,after})]
    );
    await client.query("COMMIT");
    return NextResponse.json({adjustment:saved.rows[0],stockAfter:after},{status:201});
  }catch(e){
    await client.query("ROLLBACK");
    console.error("stock adjustment failed",e);
    return NextResponse.json({error:"Could not adjust stock. Ensure migration 005 is applied."},{status:503});
  }finally{client.release()}
}
