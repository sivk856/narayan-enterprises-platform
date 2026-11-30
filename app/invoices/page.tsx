"use client";
import { FormEvent, useEffect, useState } from "react";

type Customer = { id: string; name: string; mobile: string };
type Product = { id: string; name: string; selling_price: string; stock_quantity: string; unit: string };
type Line = { productId: string; description: string; quantity: string; unitPrice: string; taxRate: string };
type Invoice = { id: string; invoice_number: string; invoice_date: string; invoice_type: string; grand_total: string; amount_paid: string; status: string; customer_name?: string | null };

const blankLine = (): Line => ({ productId: "", description: "", quantity: "1", unitPrice: "0", taxRate: "0" });
const inr = (v: string | number) => Number(v || 0).toLocaleString("en-IN", { style: "currency", currency: "INR" });

export default function InvoicesPage() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [customerId, setCustomerId] = useState("");
  const [invoiceType, setInvoiceType] = useState("NON_GST");
  const [discount, setDiscount] = useState("0");
  const [paid, setPaid] = useState("0");
  const [paymentMethod, setPaymentMethod] = useState("CASH");
  const [lines, setLines] = useState<Line[]>([blankLine()]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function load() {
    setLoading(true); setError("");
    try {
      const [cr, pr, ir] = await Promise.all([
        fetch("/api/business/customers", { cache: "no-store" }),
        fetch("/api/business/products", { cache: "no-store" }),
        fetch("/api/business/invoices", { cache: "no-store" }),
      ]);
      const [cd, pd, id] = await Promise.all([cr.json(), pr.json(), ir.json()]);
      if (!cr.ok) throw new Error(cd.error || "Could not load customers.");
      if (!pr.ok) throw new Error(pd.error || "Could not load products.");
      if (!ir.ok) throw new Error(id.error || "Could not load invoices.");
      setCustomers(cd.customers || []); setProducts(pd.products || []); setInvoices(id.invoices || []);
    } catch (e) { setError(e instanceof Error ? e.message : "Unable to load billing workspace."); }
    finally { setLoading(false); }
  }
  useEffect(() => { void load(); }, []);

  function updateLine(index: number, patch: Partial<Line>) {
    setLines(current => current.map((line, i) => i === index ? { ...line, ...patch } : line));
  }
  function chooseProduct(index: number, id: string) {
    const product = products.find(p => p.id === id);
    updateLine(index, product ? { productId: id, description: product.name, unitPrice: String(Number(product.selling_price)), taxRate: "0" } : { productId: "", description: "", unitPrice: "0" });
  }

  const subtotal = lines.reduce((sum, line) => sum + Math.max(0, Number(line.quantity) || 0) * Math.max(0, Number(line.unitPrice) || 0), 0);
  const tax = invoiceType === "GST" ? lines.reduce((sum, line) => sum + (Math.max(0, Number(line.quantity) || 0) * Math.max(0, Number(line.unitPrice) || 0) * Math.max(0, Number(line.taxRate) || 0) / 100), 0) : 0;
  const total = Math.max(0, subtotal - Math.max(0, Number(discount) || 0) + tax);

  async function submit(e: FormEvent) {
    e.preventDefault(); setBusy(true); setError(""); setNotice("");
    try {
      const response = await fetch("/api/business/invoices", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerId: customerId || null, invoiceType, discountTotal: Number(discount), amountPaid: Number(paid), paymentMethod,
          items: lines.map(line => ({ productId: line.productId || null, description: line.description, quantity: Number(line.quantity), unitPrice: Number(line.unitPrice), taxRate: Number(line.taxRate) })),
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Invoice could not be saved.");
      setNotice("Invoice " + data.invoice.invoice_number + " saved successfully. Stock was updated.");
      setLines([blankLine()]); setDiscount("0"); setPaid("0"); setCustomerId("");
      await load();
    } catch (e) { setError(e instanceof Error ? e.message : "Invoice could not be saved."); }
    finally { setBusy(false); }
  }

  return <main className="wrap">
    <section className="hero"><span className="pill">Database-backed billing</span><h1>Billing & Invoices</h1><p>Create GST or non-GST invoices, record received payment and deduct sold quantities from stock in one database transaction.</p></section>
    <article className="card" style={{ marginTop: 18 }}>
      <h2>Create invoice</h2>
      {loading ? <p className="muted">Loading billing data...</p> : <form className="stack" onSubmit={submit}>
        <label>Customer (optional)<select value={customerId} onChange={e => setCustomerId(e.target.value)}><option value="">Walk-in customer</option>{customers.map(c => <option key={c.id} value={c.id}>{c.name} · {c.mobile}</option>)}</select></label>
        <label>Invoice type<select value={invoiceType} onChange={e => setInvoiceType(e.target.value)}><option value="NON_GST">Non-GST</option><option value="GST">GST</option></select></label>
        <h3>Items</h3>
        {lines.map((line, index) => <div className="card" key={index} style={{ padding: 14 }}>
          <b>Item {index + 1}</b>
          <label>Choose inventory product<select value={line.productId} onChange={e => chooseProduct(index, e.target.value)}><option value="">Manual item / service</option>{products.map(p => <option key={p.id} value={p.id}>{p.name} · Stock {p.stock_quantity} {p.unit}</option>)}</select></label>
          <input value={line.description} onChange={e => updateLine(index, { description: e.target.value, productId: "" })} placeholder="Item or service description" required />
          <div className="grid" style={{ margin: 0 }}>
            <label>Qty<input type="number" min="0.001" step="0.001" value={line.quantity} onChange={e => updateLine(index, { quantity: e.target.value })} required /></label>
            <label>Unit price (₹)<input type="number" min="0" step="0.01" value={line.unitPrice} onChange={e => updateLine(index, { unitPrice: e.target.value })} required /></label>
            {invoiceType === "GST" && <label>GST %<input type="number" min="0" max="100" step="0.01" value={line.taxRate} onChange={e => updateLine(index, { taxRate: e.target.value })} /></label>}
          </div>
          <button type="button" className="danger" disabled={lines.length === 1} onClick={() => setLines(v => v.filter((_, i) => i !== index))}>Remove item</button>
        </div>)}
        <button type="button" className="cta" onClick={() => setLines(v => [...v, blankLine()])}>+ Add another item</button>
        <label>Discount (₹)<input type="number" min="0" step="0.01" value={discount} onChange={e => setDiscount(e.target.value)} /></label>
        <label>Payment received (₹)<input type="number" min="0" step="0.01" value={paid} onChange={e => setPaid(e.target.value)} /></label>
        {Number(paid) > 0 && <label>Payment method<select value={paymentMethod} onChange={e => setPaymentMethod(e.target.value)}><option value="CASH">Cash</option><option value="UPI">UPI</option><option value="CARD">Card</option><option value="BANK_TRANSFER">Bank transfer</option><option value="OTHER">Other</option></select></label>}
        <div className="card"><p>Subtotal: <b>{inr(subtotal)}</b></p>{invoiceType === "GST" && <p>GST: <b>{inr(tax)}</b></p>}<p>Discount: <b>{inr(discount)}</b></p><h2>Total: {inr(total)}</h2><p>Balance: <b>{inr(Math.max(0, total - Number(paid || 0)))}</b></p></div>
        <button className="cta" disabled={busy}>{busy ? "Saving invoice..." : "Save invoice & update stock"}</button>
      </form>}
      {error && <p role="alert" style={{ color: "#b91c1c" }}>{error}</p>}
      {notice && <p role="status" style={{ color: "#166534" }}>{notice}</p>}
    </article>
    <article className="card" style={{ marginTop: 16 }}>
      <div className="entry"><h2>Recent invoices ({invoices.length})</h2><button className="cta" onClick={() => void load()}>Refresh</button></div>
      {invoices.length ? invoices.map(invoice => <div className="entry" key={invoice.id}><div><b>{invoice.invoice_number}</b><p className="muted">{invoice.customer_name || "Walk-in"} · {new Date(invoice.invoice_date).toLocaleDateString("en-IN")} · {invoice.invoice_type}</p></div><div><b>{inr(invoice.grand_total)}</b><p className="muted">{invoice.status} · Paid {inr(invoice.amount_paid)}</p><p><a href={"/invoices/"+invoice.id}>View / Print PDF →</a></p></div></div>) : <p className="muted">No invoices yet.</p>}
    </article>
    <p className="muted">Demo milestone: invoice listing and creation are database-backed. GST rates must be selected and verified by the business; PDF/print and refunds are separate upcoming tasks. Requires Neon connection and schema.</p>
    <a href="/dashboard">← Dashboard</a>
  </main>;
}
