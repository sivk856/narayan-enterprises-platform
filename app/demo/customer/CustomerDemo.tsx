"use client";
import Link from "next/link";
import {useState} from "react";
import type {DemoProduct,DemoInvoice,DemoOrder} from "../../../lib/demo-records";
const money=(n:number)=>new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",maximumFractionDigits:0}).format(n);
type Product=Omit<DemoProduct,"stock">;
type Order=Omit<DemoOrder,"customer"|"customerId">;
type Invoice=Omit<DemoInvoice,"customer"|"customerId">;
const tabs=["My orders","My invoices","Catalog","My account"] as const;
export default function CustomerDemo({products,orders,invoices}:{products:Product[];orders:Order[];invoices:Invoice[]}) {
 const [tab,setTab]=useState<typeof tabs[number]>("My orders");
 const [quantity,setQuantity]=useState<Record<string,number>>({});
 const [drafts,setDrafts]=useState<Order[]>([]);
 const [notice,setNotice]=useState("");
 function addDraft(p:Product) {
  const count=quantity[p.sku]??1;
  if(!Number.isInteger(count)||count<1||count>10)return;
  const newId="DEMO-DRAFT-"+String(drafts.length+1).padStart(3,"0");
  setDrafts(v=>[...v,{id:newId,item:p.name,quantity:count,total:count*p.price,status:"Demo draft"}]);
  setNotice("Sample order draft created. No actual order or payment was submitted.");setTab("My orders");
 }
 return <main className="wrap demo-shell">
 <header className="auth-header"><Link className="brand" href="/"><span className="brand-mark">N</span><span><strong>Narayan Enterprises</strong><small>Demo customer</small></span></Link><form method="post" action="/api/demo/session"><button className="button button-quiet" name="action" value="logout">Sign out / Switch role</button></form></header>
 <section className="demo-heading"><div><span className="demo-role">Customer account</span><h1>My customer dashboard</h1><p className="muted">Welcome, Sample customer A. Explore your own fictional orders and invoices.</p></div></section>
 <section className="grid demo-metrics"><article className="card"><p className="muted">My orders</p><h2>{orders.length+drafts.length}</h2></article><article className="card"><p className="muted">Ready for pickup</p><h2>{orders.filter(o=>o.status==="Ready for pickup").length}</h2></article><article className="card"><p className="muted">My invoices</p><h2>{invoices.length}</h2></article><article className="card"><p className="muted">Sample catalog</p><h2>{products.length}</h2></article></section>
 {notice&&<p role="status" className="demo-notice">{notice}</p>}
 <section className="card demo-records"><div className="tabs demo-tabs" aria-label="Customer sections">{tabs.map(t=><button key={t} type="button" className={tab===t?"active":""} aria-pressed={tab===t} onClick={()=>{setTab(t);setNotice("")}}>{t}</button>)}</div>
 {tab==="My orders"&&<div className="demo-table-wrap"><table className="demo-table"><thead><tr><th>Order</th><th>Product</th><th>Qty</th><th>Total</th><th>Status</th></tr></thead><tbody>{[...drafts,...orders].map(o=><tr key={o.id}><td>{o.id}</td><td>{o.item}</td><td>{o.quantity}</td><td>{money(o.total)}</td><td>{o.status}</td></tr>)}</tbody></table></div>}
 {tab==="My invoices"&&<div className="demo-table-wrap"><table className="demo-table"><thead><tr><th>Invoice</th><th>Status</th><th>Total</th></tr></thead><tbody>{invoices.map(i=><tr key={i.id}><td>{i.id}</td><td>{i.status}</td><td>{money(i.total)}</td></tr>)}</tbody></table></div>}
 {tab==="Catalog"&&<div className="demo-product-grid">{products.map(p=><article className="demo-item" key={p.sku}><div><small>{p.category}</small><h3>{p.name}</h3><p>{money(p.price)} per item</p></div><label>Quantity<select value={quantity[p.sku]??1} onChange={e=>setQuantity(v=>({...v,[p.sku]:Number(e.target.value)}))}>{Array.from({length:10},(_,i)=><option key={i+1}>{i+1}</option>)}</select></label><button className="cta" onClick={()=>addDraft(p)}>Create sample order</button></article>)}</div>}
 {tab==="My account"&&<div className="demo-account"><h2>Sample customer A</h2><p>Demo ID: <strong>demo-user</strong></p><p>Access: own sample orders and invoices only.</p><p>No real personal or contact details are stored.</p></div>}
 </section><p className="muted demo-note">Demo only. Order drafts stay in this browser tab and reset on reload. No real order, invoice or payment is created.</p>
 </main>;
}
