import {canReadBusinessModule} from "../../../../lib/business-access";
import { NextRequest, NextResponse } from "next/server";
import { getPool } from "../../../../lib/db";
import { readSession } from "../../../../lib/auth";

export const runtime = "nodejs";

type ReturnItem = { invoiceItemId: string; quantity: number };

export async function GET(req: NextRequest) {
  const s = await readSession(req);
  if (!s) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
 if(!canReadBusinessModule(s.role,"refunds"))return NextResponse.json({error:"Permission denied."},{status:403,headers:{"Cache-Control":"no-store"}});

  try {
    const r = await getPool().query(
      `SELECT r.id,r.invoice_id,r.amount,r.method,r.reference,r.reason,r.created_at,
              i.invoice_number,
              COALESCE(json_agg(json_build_object('invoiceItemId',ri.invoice_item_id,'quantity',ri.quantity))
                FILTER (WHERE ri.id IS NOT NULL), '[]'::json) AS returned_items
       FROM invoice_refunds r
       JOIN invoices i ON i.id=r.invoice_id AND i.business_id=r.business_id
       LEFT JOIN invoice_refund_items ri ON ri.refund_id=r.id AND ri.business_id=r.business_id
       WHERE r.business_id=$1
       GROUP BY r.id,i.invoice_number
       ORDER BY r.created_at DESC LIMIT 500`,
      [s.businessId]
    );
    return NextResponse.json({ refunds: r.rows });
  } catch (e) {
    console.error("refund list failed", e);
    return NextResponse.json({ error: "Could not load refunds. Apply migrations 003 and 004 first." }, { status: 503 });
  }
}

export async function POST(req: NextRequest) {
  const s = await readSession(req);
  if (!s) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  if (!["OWNER", "ADMIN"].includes(s.role)) return NextResponse.json({ error: "Only owner/admin can approve refunds." }, { status: 403 });

  const c = await getPool().connect();
  try {
    const b = await req.json();
    const invoiceId = String(b.invoiceId || "");
    const amount = Number(b.amount);
    const method = String(b.method || "CASH");
    const reference = String(b.reference || "").trim() || null;
    const reason = String(b.reason || "").trim() || null;
    const returnItems = b.returnItems as ReturnItem[] | undefined;
    if (!invoiceId || !Number.isFinite(amount) || amount <= 0 || !["CASH","UPI","CARD","BANK_TRANSFER","OTHER"].includes(method)) {
      return NextResponse.json({ error: "Enter a valid invoice, positive refund amount and method." }, { status: 400 });
    }
    if (returnItems !== undefined && (!Array.isArray(returnItems) || returnItems.length < 1 || returnItems.length > 100)) {
      return NextResponse.json({ error: "Select at least one valid returned product." }, { status: 400 });
    }
    await c.query("BEGIN");
    const q = await c.query(
      "SELECT id,grand_total,amount_paid,status FROM invoices WHERE id=$1 AND business_id=$2 FOR UPDATE",
      [invoiceId,s.businessId]
    );
    if (!q.rowCount || q.rows[0].status === "CANCELLED" || q.rows[0].status === "REFUNDED") throw new Error("Invoice is not eligible for refund.");
    const sum = await c.query("SELECT COALESCE(SUM(amount),0) AS total FROM invoice_refunds WHERE invoice_id=$1 AND business_id=$2", [invoiceId,s.businessId]);
    const refundable = Number(q.rows[0].amount_paid) - Number(sum.rows[0].total);
    if (amount > refundable + 0.0001) throw new Error("Refund exceeds the amount actually collected and not yet refunded.");

    const normalized: ReturnItem[] = Array.isArray(returnItems) ? returnItems.map((x) => ({
      invoiceItemId: String(x.invoiceItemId || ""),
      quantity: Number(x.quantity)
    })) : [];
    if (normalized.some(x => !x.invoiceItemId || !Number.isFinite(x.quantity) || x.quantity <= 0) ||
        new Set(normalized.map(x => x.invoiceItemId)).size !== normalized.length) {
      throw new Error("Returned products or quantities are invalid.");
    }

    const refund = await c.query(
      "INSERT INTO invoice_refunds(business_id,invoice_id,amount,method,reference,reason,processed_by) VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING id,invoice_id,amount,method,reference,reason,created_at",
      [s.businessId,invoiceId,amount,method,reference,reason,s.userId]
    );

    for (const item of normalized) {
      const sold = await c.query(
        `SELECT ii.id,ii.product_id,ii.quantity,ii.description
         FROM invoice_items ii
         WHERE ii.id=$1 AND ii.invoice_id=$2 AND ii.business_id=$3
         FOR UPDATE`,
        [item.invoiceItemId,invoiceId,s.businessId]
      );
      if (!sold.rowCount || !sold.rows[0].product_id) throw new Error("A returned item is not a stock-tracked product from this invoice.");
      const prior = await c.query(
        "SELECT COALESCE(SUM(quantity),0) AS total FROM invoice_refund_items WHERE invoice_item_id=$1 AND business_id=$2",
        [item.invoiceItemId,s.businessId]
      );
      const remaining = Number(sold.rows[0].quantity) - Number(prior.rows[0].total);
      if (item.quantity > remaining + 0.0001) throw new Error("Returned quantity exceeds the quantity sold and not previously returned.");
      await c.query(
        "INSERT INTO invoice_refund_items(business_id,refund_id,invoice_item_id,quantity) VALUES($1,$2,$3,$4)",
        [s.businessId,refund.rows[0].id,item.invoiceItemId,item.quantity]
      );
      await c.query(
        "UPDATE products SET stock_quantity=stock_quantity+$1 WHERE id=$2 AND business_id=$3",
        [item.quantity,sold.rows[0].product_id,s.businessId]
      );
    }

    const refunded = Number(sum.rows[0].total) + amount;
    const status = refunded >= Number(q.rows[0].grand_total) ? "REFUNDED" : q.rows[0].status;
    await c.query("UPDATE invoices SET status=$1 WHERE id=$2 AND business_id=$3", [status,invoiceId,s.businessId]);
    await c.query(
      "INSERT INTO audit_logs(business_id,user_id,action,entity_type,entity_id,metadata) VALUES($1,$2,'INVOICE_REFUND_PROCESSED','INVOICE',$3,$4)",
      [s.businessId,s.userId,invoiceId,JSON.stringify({amount,method,refunded,status,returnedItems:normalized.length})]
    );
    await c.query("COMMIT");
    return NextResponse.json({ refund: refund.rows[0], totalRefunded: refunded, status, returnedItemCount: normalized.length }, { status: 201 });
  } catch (e) {
    await c.query("ROLLBACK").catch(() => {});
    const m = e instanceof Error ? e.message : "Refund failed";
    const bad = /not eligible|exceeds the amount|Returned|returned item|returned products/i.test(m);
    console.error("refund create failed",m);
    return NextResponse.json({ error: bad ? m : "Could not process refund. Confirm migrations 003 and 004 are applied." }, { status: bad ? 400 : 503 });
  } finally {
    c.release();
  }
}
