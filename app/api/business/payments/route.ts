import {canReadBusinessModule} from "../../../../lib/business-access";
import { NextRequest, NextResponse } from "next/server";
import { getPool } from "../../../../lib/db";
import { readSession } from "../../../../lib/auth";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const session = await readSession(req);
  if (!session) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
 if(!canReadBusinessModule(session.role,"payments"))return NextResponse.json({error:"Permission denied."},{status:403,headers:{"Cache-Control":"no-store"}});

  const invoiceId = req.nextUrl.searchParams.get("invoiceId");
  try {
    const result = await getPool().query(
      `SELECT p.id,p.invoice_id,p.amount,p.method,p.reference,p.note,p.created_at,
              i.invoice_number,u.full_name AS received_by_name
       FROM invoice_payments p
       JOIN invoices i ON i.id=p.invoice_id AND i.business_id=p.business_id
       LEFT JOIN users u ON u.id=p.received_by
       WHERE p.business_id=$1 AND ($2::uuid IS NULL OR p.invoice_id=$2)
       ORDER BY p.created_at DESC LIMIT 500`,
      [session.businessId, invoiceId]
    );
    return NextResponse.json({ payments: result.rows });
  } catch (error) {
    console.error("payment history failed", error);
    return NextResponse.json({ error: "Could not load payment history. Apply migration 002 first." }, { status: 503 });
  }
}

export async function POST(req: NextRequest) {
  const session = await readSession(req);
  if (!session) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  if (!["OWNER", "ADMIN", "CASHIER"].includes(session.role)) return NextResponse.json({ error: "Permission denied." }, { status: 403 });
  const client = await getPool().connect();
  try {
    const body = await req.json();
    const invoiceId = String(body.invoiceId || "");
    const amount = Number(body.amount);
    const method = String(body.method || "CASH");
    const reference = String(body.reference || "").trim() || null;
    const note = String(body.note || "").trim() || null;
    if (!invoiceId || !Number.isFinite(amount) || amount <= 0 || !["CASH","UPI","CARD","BANK_TRANSFER","OTHER"].includes(method)) {
      return NextResponse.json({ error: "Enter a valid invoice, positive payment amount and payment method." }, { status: 400 });
    }
    await client.query("BEGIN");
    const found = await client.query(
      "SELECT id,grand_total,amount_paid,status FROM invoices WHERE id=$1 AND business_id=$2 FOR UPDATE",
      [invoiceId, session.businessId]
    );
    if (!found.rowCount || found.rows[0].status === "CANCELLED" || found.rows[0].status === "REFUNDED") throw new Error("Invoice is unavailable for payment.");
    const balance = Number(found.rows[0].grand_total) - Number(found.rows[0].amount_paid);
    if (amount > balance + 0.0001) throw new Error("Payment exceeds the outstanding balance.");
    const payment = await client.query(
      "INSERT INTO invoice_payments(business_id,invoice_id,amount,method,reference,note,received_by) VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING id,invoice_id,amount,method,reference,note,created_at",
      [session.businessId, invoiceId, amount, method, reference, note, session.userId]
    );
    const newPaid = Math.round((Number(found.rows[0].amount_paid) + amount) * 100) / 100;
    const newStatus = newPaid >= Number(found.rows[0].grand_total) ? "PAID" : "PARTIAL";
    await client.query("UPDATE invoices SET amount_paid=$1,status=$2 WHERE id=$3 AND business_id=$4", [newPaid,newStatus,invoiceId,session.businessId]);
    await client.query(
      "INSERT INTO audit_logs(business_id,user_id,action,entity_type,entity_id,metadata) VALUES($1,$2,'INVOICE_PAYMENT_RECEIVED','INVOICE',$3,$4)",
      [session.businessId,session.userId,invoiceId,JSON.stringify({amount,method,reference})]
    );
    await client.query("COMMIT");
    return NextResponse.json({ payment: payment.rows[0], amountPaid: newPaid, status: newStatus }, { status: 201 });
  } catch (error) {
    await client.query("ROLLBACK").catch(()=>{});
    const message = error instanceof Error ? error.message : "Payment failed.";
    const clientError = /unavailable for payment|exceeds the outstanding balance/.test(message);
    return NextResponse.json({ error: clientError ? message : "Could not record payment. Apply migration 002 and check database setup." }, { status: clientError ? 400 : 503 });
  } finally { client.release(); }
}
