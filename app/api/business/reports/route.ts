import {canReadBusinessModule} from "../../../../lib/business-access";
import { NextRequest, NextResponse } from "next/server";
import { getPool } from "../../../../lib/db";
import { readSession } from "../../../../lib/auth";

export const runtime = "nodejs";

function validDate(value: string) { return /^\d{4}-\d{2}-\d{2}$/.test(value); }

export async function GET(req: NextRequest) {
  const session = await readSession(req);
  if (!session) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
 if(!canReadBusinessModule(session.role,"reports"))return NextResponse.json({error:"Permission denied."},{status:403});

  const now = new Date();
  const defaultFrom = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString().slice(0, 10);
  const from = req.nextUrl.searchParams.get("from") || defaultFrom;
  const to = req.nextUrl.searchParams.get("to") || now.toISOString().slice(0, 10);
  if (!validDate(from) || !validDate(to) || from > to) return NextResponse.json({ error: "Choose a valid date range." }, { status: 400 });
  try {
    const db = getPool();
    const params = [session.businessId, from, to];
    const [sales, purchases, expenses, refunds, suppliers] = await Promise.all([
      db.query(`SELECT COUNT(*)::int AS invoice_count, COALESCE(SUM(grand_total),0) AS billed, COALESCE(SUM(amount_paid),0) AS collected FROM invoices WHERE business_id=$1 AND invoice_date BETWEEN $2::date AND $3::date AND status <> 'CANCELLED'`, params),
      db.query(`SELECT COUNT(*)::int AS purchase_count, COALESCE(SUM(grand_total),0) AS total FROM purchases WHERE business_id=$1 AND purchase_date BETWEEN $2::date AND $3::date`, params),
      db.query(`SELECT COUNT(*)::int AS expense_count, COALESCE(SUM(amount),0) AS total FROM expenses WHERE business_id=$1 AND expense_date BETWEEN $2::date AND $3::date`, params),
      db.query(`SELECT COUNT(*)::int AS refund_count, COALESCE(SUM(amount),0) AS total FROM invoice_refunds WHERE business_id=$1 AND created_at >= $2::date AND created_at < ($3::date + INTERVAL '1 day')`, params),
      db.query(`SELECT s.id,s.name,COUNT(p.id)::int AS purchase_count,COALESCE(SUM(p.grand_total),0) AS total FROM suppliers s LEFT JOIN purchases p ON p.supplier_id=s.id AND p.business_id=s.business_id AND p.purchase_date BETWEEN $2::date AND $3::date WHERE s.business_id=$1 GROUP BY s.id,s.name ORDER BY SUM(p.grand_total) DESC NULLS LAST,s.name LIMIT 100`, params)
    ]);
    const n = (v: unknown) => Number(v || 0);
    const billed = n(sales.rows[0].billed), collected = n(sales.rows[0].collected);
    const purchaseTotal = n(purchases.rows[0].total), expenseTotal = n(expenses.rows[0].total), refundTotal = n(refunds.rows[0].total);
    return NextResponse.json({
      period: { from, to },
      sales: { invoiceCount: n(sales.rows[0].invoice_count), billed, collected, outstanding: Math.max(0, billed - collected) },
      purchases: { count: n(purchases.rows[0].purchase_count), total: purchaseTotal },
      expenses: { count: n(expenses.rows[0].expense_count), total: expenseTotal },
      refunds: { count: n(refunds.rows[0].refund_count), total: refundTotal },
      cashMovement: collected - refundTotal - purchaseTotal - expenseTotal,
      supplierTotals: suppliers.rows.map((r: {id:string;name:string;purchase_count:number;total:string|number}) => ({ id:r.id, name:r.name, purchaseCount:Number(r.purchase_count), total:n(r.total) }))
    });
  } catch (error) {
    console.error("business reports failed", error);
    return NextResponse.json({ error: "Could not load reports. Confirm database schema and migrations 002/003 are applied." }, { status: 503 });
  }
}
