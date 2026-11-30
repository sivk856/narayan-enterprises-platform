"use client";
import { useEffect, useState } from "react";

type Report = {
  period: { from: string; to: string };
  sales: { invoiceCount: number; billed: number; collected: number; outstanding: number };
  purchases: { count: number; total: number };
  expenses: { count: number; total: number };
  refunds: { count: number; total: number };
  cashMovement: number;
  supplierTotals: { id: string; name: string; purchaseCount: number; total: number }[];
};

const money = (value: number) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(value);

export default function ReportsPage() {
  const today = new Date().toISOString().slice(0, 10);
  const monthStart = new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), 1)).toISOString().slice(0, 10);
  const [from, setFrom] = useState(monthStart);
  const [to, setTo] = useState(today);
  const [report, setReport] = useState<Report | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function load() {
    setLoading(true); setError("");
    try {
      const res = await fetch(`/api/business/reports?from=${from}&to=${to}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Report could not be loaded.");
      setReport(data);
    } catch (e) { setError(e instanceof Error ? e.message : "Report could not be loaded."); }
    finally { setLoading(false); }
  }
  useEffect(() => { void load(); }, []);

  return <main className="wrap">
    <section className="hero"><span className="pill">Business analytics</span><h1>Reports & cash movement</h1><p>Sales, collections, supplier purchases, expenses and refunds for your selected period.</p></section>
    <section className="card">
      <div className="grid">
        <label>From date<input type="date" value={from} onChange={e => setFrom(e.target.value)} /></label>
        <label>To date<input type="date" value={to} onChange={e => setTo(e.target.value)} /></label>
      </div>
      <button className="cta" onClick={load} disabled={loading}>{loading ? "Loading..." : "Generate report"}</button>
      {error && <p role="alert">{error}</p>}
    </section>
    {report && <>
      <section className="grid">
        <article className="card"><h3>Sales billed</h3><h2>{money(report.sales.billed)}</h2><p>{report.sales.invoiceCount} invoices</p></article>
        <article className="card"><h3>Amount collected</h3><h2>{money(report.sales.collected)}</h2><p>Outstanding: {money(report.sales.outstanding)}</p></article>
        <article className="card"><h3>Purchases</h3><h2>{money(report.purchases.total)}</h2><p>{report.purchases.count} purchase entries</p></article>
        <article className="card"><h3>Expenses</h3><h2>{money(report.expenses.total)}</h2><p>{report.expenses.count} expense entries</p></article>
        <article className="card"><h3>Refunds</h3><h2>{money(report.refunds.total)}</h2><p>{report.refunds.count} refunds</p></article>
        <article className="card"><h3>Net cash movement</h3><h2>{money(report.cashMovement)}</h2><p>Collections − refunds − purchases − expenses</p></article>
      </section>
      <section className="card"><h2>Supplier-wise purchases</h2>
        {report.supplierTotals.length === 0 ? <p>No supplier purchase records in this period.</p> :
          <div style={{overflowX:"auto"}}><table><thead><tr><th>Supplier</th><th>Entries</th><th>Total purchases</th></tr></thead><tbody>
            {report.supplierTotals.map(s => <tr key={s.id}><td>{s.name}</td><td>{s.purchaseCount}</td><td>{money(s.total)}</td></tr>)}
          </tbody></table></div>}
      </section>
      <p className="muted">Note: Net cash movement is not accounting profit. It excludes opening/closing stock, cost of goods sold, taxes, credit purchases and other adjustments.</p>
    </>}
    <p><a href="/dashboard">← Back to dashboard</a></p>
  </main>;
}
