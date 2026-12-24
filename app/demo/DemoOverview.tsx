"use client";
import Link from "next/link";
import {useState} from "react";
import type {DemoProduct,DemoInvoice,DemoOrder} from "../../lib/demo-records";
import "./workspace.css";
const money=(n:number)=>new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",maximumFractionDigits:0}).format(n);
const tabs=["Inventory","Orders","Invoices","Customers"] as const;
export default function DemoOverview({products,orders,invoices}:{products:DemoProduct[];orders:DemoOrder[];invoices:DemoInvoice[]}) {
 const [tab,setTab]=useState<typeof tabs[number]>("Inventory");
 const [query,setQuery]=useState("");
 const customers=Array.from(new Set(orders.map(o=>o.customer)));
 const match=(...values:(string|number)[])=>values.join(" ").toLowerCase().includes(query.trim().toLowerCase());
 const records=tab==="Inventory"?products.filter(p=>match(p.name,p.sku,p.category)).map(p=>[p.name,p.sku,p.category,`${p.stock}${p.stock<5?" · Low":""}`,money(p.price)]):tab==="Orders"?orders.filter(o=>match(o.id,o.customer,o.item,o.status)).map(o=>[o.id,o.customer,o.item,o.quantity,money(o.total),o.status]):tab==="Invoices"?invoices.filter(i=>match(i.id,i.customer,i.status)).map(i=>[i.id,i.customer,i.status,money(i.total)]):customers.filter(c=>match(c)).map(c=>[c,orders.filter(o=>o.customer===c).length,invoices.filter(i=>i.customer===c).length]);
 const headers=tab==="Inventory"?["Product","SKU","Category","Stock","Price"]:tab==="Orders"?["Order","Customer","Product","Qty","Total","Status"]:tab==="Invoices"?["Invoice","Customer","Status","Total"]:["Customer","Orders","Invoices"];
 return <main className="wrap demo-shell">
 <header className="auth-header"><Link className="brand" href="/"><span className="brand-mark">N</span><span><strong>Narayan Enterprises</strong><small>Demo admin</small></span></Link><form method="post" action="/api/demo/session"><button className="button button-quiet" name="action" value="logout">Sign out / Switch role</button></form></header>
 <section className="demo-heading"><div><span className="demo-role">Admin account</span><h1>Admin dashboard</h1><p className="muted">Manage the fictional workspace preview. Real business data and admin privileges are not available.</p></div><Link className="button button-small" href="/demo/whatsapp" prefetch={false}>WhatsApp Studio →</Link></section>
 <section className="grid demo-metrics" aria-label="Sample business metrics">
 <article className="card"><p className="muted">Products</p><h2>{products.length}</h2><small>{products.filter(p=>p.stock<5).length} low stock</small></article>
 <article className="card"><p className="muted">Orders</p><h2>{orders.length}</h2><small>{customers.length} sample customers</small></article>
 <article className="card"><p className="muted">Sample invoice total</p><h2>{money(invoices.reduce((s,i)=>s+i.total,0))}</h2></article>
 <article className="card"><p className="muted">Pending amount</p><h2>{money(invoices.filter(i=>i.status==="Pending").reduce((s,i)=>s+i.total,0))}</h2></article>
 </section>
 <section className="card demo-records"><div className="demo-heading"><div className="tabs demo-tabs" aria-label="Sample records">{tabs.map(t=><button type="button" key={t} className={tab===t?"active":""} aria-pressed={tab===t} onClick={()=>{setTab(t);setQuery("")}}>{t}</button>)}</div><label className="demo-search">Search records<input value={query} onChange={e=>setQuery(e.target.value)} placeholder={"Search "+tab.toLowerCase()}/></label></div>
 <div className="demo-table-wrap"><table className="demo-table"><thead><tr>{headers.map(h=><th key={h}>{h}</th>)}</tr></thead><tbody>{records.map(r=><tr key={r[0]}>{r.map((v,i)=><td key={i}>{v}</td>)}</tr>)}</tbody></table></div>
 {!records.length&&<p className="muted" role="status">No matching sample records.</p>}
 </section><p className="muted demo-note">Read-only admin preview. Sign out to try the separate customer account.</p>
 </main>;
}
