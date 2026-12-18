import {canReadBusinessModule} from "../../../../lib/business-access";
import { NextRequest, NextResponse } from "next/server";
import { getPool } from "../../../../lib/db";
import { readSession } from "../../../../lib/auth";

export const runtime = "nodejs";

type InvoiceItemInput = {
  productId?: string | null;
  description?: string;
  quantity?: number;
  unitPrice?: number;
  taxRate?: number;
};

const money = (value: number) => Math.round((value + Number.EPSILON) * 100) / 100;

export async function GET(req: NextRequest) {
  const session = await readSession(req);
  if (!session) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
 if(!canReadBusinessModule(session.role,"invoices"))return NextResponse.json({error:"Permission denied."},{status:403,headers:{"Cache-Control":"no-store"}});


  try {
    const result = await getPool().query(
      `SELECT i.id, i.invoice_number, i.invoice_date, i.invoice_type,
              i.subtotal, i.discount_total, i.tax_total, i.grand_total,
              i.amount_paid, i.status, i.created_at,
              c.name AS customer_name, c.mobile AS customer_mobile
       FROM invoices i
       LEFT JOIN customers c
         ON c.id = i.customer_id AND c.business_id = i.business_id
       WHERE i.business_id = $1
       ORDER BY i.created_at DESC
       LIMIT 200`,
      [session.businessId]
    );
    return NextResponse.json({ invoices: result.rows });
  } catch (error) {
    console.error("invoice list failed", error);
    return NextResponse.json({ error: "Could not load invoices. Check database setup." }, { status: 503 });
  }
}

export async function POST(req: NextRequest) {
  const session = await readSession(req);
  if (!session) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  if (!["OWNER", "ADMIN", "CASHIER"].includes(session.role)) {
    return NextResponse.json({ error: "You do not have permission to create invoices." }, { status: 403 });
  }

  const pool = getPool();
  const client = await pool.connect();

  try {
    const body = await req.json();
    const items = body.items as InvoiceItemInput[];
    const invoiceType = body.invoiceType === "GST" ? "GST" : "NON_GST";
    const customerId = typeof body.customerId === "string" && body.customerId ? body.customerId : null;
    const discount = Number(body.discountTotal ?? 0);
    const amountPaid = Number(body.amountPaid ?? 0);
    const paymentMethod = String(body.paymentMethod || "CASH");
    const paymentReference = String(body.paymentReference || "").trim() || null;
    if (!["CASH","UPI","CARD","BANK_TRANSFER","OTHER"].includes(paymentMethod)) {
      return NextResponse.json({ error: "Choose a valid payment method." }, { status: 400 });
    }

    if (!Array.isArray(items) || items.length < 1 || items.length > 100) {
      return NextResponse.json({ error: "Add between 1 and 100 invoice items." }, { status: 400 });
    }
    if (![discount, amountPaid].every(Number.isFinite) || discount < 0 || amountPaid < 0) {
      return NextResponse.json({ error: "Discount and payment must be valid non-negative amounts." }, { status: 400 });
    }

    const normalized = items.map((item) => ({
      productId: item.productId || null,
      description: String(item.description || "").trim(),
      quantity: Number(item.quantity),
      unitPrice: Number(item.unitPrice),
      taxRate: Number(item.taxRate ?? 0),
    }));

    if (normalized.some((item) =>
      (!item.productId && item.description.length < 1) ||
      !Number.isFinite(item.quantity) || item.quantity <= 0 ||
      !Number.isFinite(item.unitPrice) || item.unitPrice < 0 ||
      !Number.isFinite(item.taxRate) || item.taxRate < 0 || item.taxRate > 100
    )) {
      return NextResponse.json({ error: "Each item needs a description or product, positive quantity, valid price and tax rate (0–100%)." }, { status: 400 });
    }

    await client.query("BEGIN");

    if (customerId) {
      const customer = await client.query(
        "SELECT id FROM customers WHERE id = $1 AND business_id = $2",
        [customerId, session.businessId]
      );
      if (customer.rowCount === 0) {
        await client.query("ROLLBACK");
        return NextResponse.json({ error: "Customer not found in this business." }, { status: 400 });
      }
    }

    let subtotal = 0;
    let taxTotal = 0;
    const resolvedItems: Array<{ productId: string | null; description: string; quantity: number; unitPrice: number; taxRate: number; lineTotal: number }> = [];

    for (const item of normalized) {
      let description = item.description;
      if (item.productId) {
        const product = await client.query(
          "SELECT id, name, selling_price FROM products WHERE id = $1 AND business_id = $2 AND is_active = true FOR UPDATE",
          [item.productId, session.businessId]
        );
        if (product.rowCount === 0) throw new Error("A selected product is unavailable in this business.");
        description = description || product.rows[0].name;
      }

      const base = money(item.quantity * item.unitPrice);
      const tax = invoiceType === "GST" ? money(base * item.taxRate / 100) : 0;
      subtotal = money(subtotal + base);
      taxTotal = money(taxTotal + tax);
      resolvedItems.push({ ...item, description, lineTotal: money(base + tax) });
    }

    const grandTotal = money(subtotal - discount + taxTotal);
    if (discount > subtotal + taxTotal || amountPaid > grandTotal) {
      throw new Error("Discount cannot exceed the invoice total and payment cannot exceed the amount due.");
    }

    const status = amountPaid === 0 ? "UNPAID" : amountPaid === grandTotal ? "PAID" : "PARTIAL";
    const invoiceNumber = `INV-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;

    const invoice = await client.query(
      `INSERT INTO invoices
       (business_id, customer_id, invoice_number, invoice_type, subtotal, discount_total, tax_total, grand_total, amount_paid, status)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
       RETURNING id, invoice_number, invoice_date, invoice_type, subtotal, discount_total, tax_total, grand_total, amount_paid, status`,
      [session.businessId, customerId, invoiceNumber, invoiceType, subtotal, discount, taxTotal, grandTotal, amountPaid, status]
    );

    if (amountPaid > 0) {
      await client.query(
        "INSERT INTO invoice_payments(business_id,invoice_id,amount,method,reference,received_by) VALUES($1,$2,$3,$4,$5,$6)",
        [session.businessId, invoice.rows[0].id, amountPaid, paymentMethod, paymentReference, session.userId]
      );
    }

    for (const item of resolvedItems) {
      if (item.productId) {
        const stockUpdate = await client.query(
          "UPDATE products SET stock_quantity = stock_quantity - $1 WHERE id = $2 AND business_id = $3 AND stock_quantity >= $1 RETURNING id",
          [item.quantity, item.productId, session.businessId]
        );
        if (stockUpdate.rowCount === 0) throw new Error(`Insufficient stock for ${item.description}.`);
      }

      await client.query(
        `INSERT INTO invoice_items
         (business_id, invoice_id, product_id, description, quantity, unit_price, tax_rate, line_total)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
        [session.businessId, invoice.rows[0].id, item.productId, item.description, item.quantity, item.unitPrice, invoiceType === "GST" ? item.taxRate : 0, item.lineTotal]
      );
    }

    await client.query(
      "INSERT INTO audit_logs(business_id,user_id,action,entity_type,entity_id,metadata) VALUES($1,$2,'INVOICE_CREATED','INVOICE',$3,$4)",
      [session.businessId, session.userId, invoice.rows[0].id, JSON.stringify({ invoiceNumber, itemCount: resolvedItems.length, grandTotal, amountPaid })]
    );

    await client.query("COMMIT");
    return NextResponse.json({ invoice: invoice.rows[0] }, { status: 201 });
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    const message = error instanceof Error ? error.message : "Invoice creation failed.";
    console.error("invoice create failed", message);
    const clientError = /unavailable in this business|Insufficient stock|Discount cannot/.test(message);
    return NextResponse.json(
      { error: clientError ? message : "Could not create invoice. Check database setup and item details." },
      { status: clientError ? 400 : 503 }
    );
  } finally {
    client.release();
  }
}
