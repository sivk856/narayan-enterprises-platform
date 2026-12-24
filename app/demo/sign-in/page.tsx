import Link from "next/link";
import { DEMO_ACCOUNTS } from "../../../lib/demo-session";
import "./roles.css";
export const dynamic = "force-dynamic";
export default async function DemoSignIn({searchParams}:{searchParams:Promise<{ next?: string; error?: string }>}) {
  const params=await searchParams;
  const next=params.next==="whatsapp"?"whatsapp":params.next==="customer"?"customer":"overview";
  return <main className="wrap role-shell">
    <header className="role-header"><Link className="brand" href="/"><span className="brand-mark">N</span><span><strong>Narayan Enterprises</strong><small>Demo workspace</small></span></Link><Link className="button button-quiet" href="/login">Business sign-in</Link></header>
    <section className="role-title"><h1>Sign in to the demo</h1><p className="muted">Choose a role to explore the customer or admin experience. The public demo credentials are already filled in; no personal information is required.</p></section>
    {params.error&&<p role="alert" className="status-error">{params.error==="unavailable"?"Demo sign-in is temporarily unavailable.":params.error==="role"?"This panel requires the other demo role. Sign in with the matching account below.":"Incorrect demo account or password. Use the displayed sample credentials."}</p>}
    <div className="role-grid">{[...DEMO_ACCOUNTS].reverse().map(a=><section className="card role-card" key={a.account} aria-labelledby={a.account}>
      <div className="role-card-top"><span className="role-symbol" aria-hidden="true">{a.role==="admin"?"A":"U"}</span><h2 id={a.account}>{a.role==="admin"?"Demo admin":"Demo customer"}</h2></div>
      <p className="muted">{a.role==="admin"?"View fictional inventory, customer records, orders, invoices and WhatsApp Studio.":"Browse the catalog, view your own sample orders and invoices and try a sample order."}</p>
      <form action="/api/demo/session" method="post" className="stack" aria-label={a.role==="admin"?"Demo admin sign-in":"Demo customer sign-in"}>
        <input type="hidden" name="next" value={a.role==="customer"?"customer":next==="whatsapp"?"whatsapp":"overview"}/>
        <label>Demo ID<input name="account" defaultValue={a.account} autoComplete="off" required maxLength={32}/></label>
        <label>Demo password<input name="code" defaultValue={a.code} autoComplete="off" required maxLength={32}/></label>
        <button className="cta">{a.role==="admin"?"Sign in as demo admin":"Sign in as demo customer"}</button>
      </form>
    </section>)}</div>
    <p className="role-notice">These accounts are for fictional records only. They cannot sign in to the real business, grant permissions, send messages, or charge payments. Changes made in the demo are not saved to production.</p>
  </main>;
}
