"use client";
import Link from "next/link";
import {useState} from "react";

const products=[
 {sku:"DEMO-001",name:"Notebook",stock:24,price:80},
 {sku:"DEMO-002",name:"Desk organizer",stock:4,price:240},
 {sku:"DEMO-003",name:"Packing supplies",stock:15,price:120},
];
const invoices=[
 {id:"DEMO-INV-001",customer:"Sample customer A",total:480,status:"Paid"},
 {id:"DEMO-INV-002",customer:"Sample customer B",total:320,status:"Pending"},
];
const money=(n:number)=>new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",maximumFractionDigits:0}).format(n);
export default function Demo() {
 const [tab,setTab]=useState<"Inventory"|"Invoices">("Inventory");
 const [query,setQuery]=useState("");
 return <main className="wrap demo-shell">
 <header className="auth-header"><Link className="brand" href="/"><span className="brand-mark">N</span><span><strong>Narayan Enterprises</strong><small>Sample workspace</small></span></Link><form method="post" action="/api/demo/session"><button className="button button-quiet" name="action" value="logout">Sign out</button></form></header>
 <section className="demo-heading"><div><h1>Business overview</h1><p className="muted">Explore a read-only demo. All records are fictional and isolated from actual business accounts.</p></div><Link className="button button-small" href="/demo/whatsapp" prefetch={false}>WhatsApp Studio →</Link></section>
 <section className="grid demo-metrics" aria-label="Sample business metrics">
 <article className="card"><p className="muted">Products</p><h2>{products.length}</h2></article>
 <article className="card"><p className="muted">Low stock</p><h2>{products.filter(p=>p.stock<5).length}</h2></article>
 <article className="card"><p className="muted">Sample sales</p><h2>{money(invoices.reduce((s,i)=>s+i.total,0))}</h2></article>
 <article className="card"><p className="muted">Pending amount</p><h2>{money(invoices.filter(i=>i.status==="Pending").reduce((s,i)=>s+i.total,0))}</h2></article>
 </section>
 <section className="card demo-records"><div className="demo-heading"><div className="tabs" aria-label="Sample records">{(["Inventory","Invoices"] as const).map(t=><button type="button" key={t} className={tab===t?"active":""} aria-pressed={tab===t} onClick={()=>{setTab(t);setQuery("")}}>{t}</button>)}</div><label className="demo-search">Search records<input value={query} onChange={e=>setQuery(e.target.value)} placeholder={tab==="Inventory"?"Product or SKU":"Invoice or customer"}/></label></div>
 <div className="demo-table-wrap">{tab==="Inventory"?<table className="demo-table"><thead><tr><th>Product</th><th>SKU</th><th>Stock</th><th>Price</th></tr></thead><tbody>{products.filter(p=>(p.name+" "+p.sku).toLowerCase().includes(query.toLowerCase())).map(p=><tr key={p.sku}><td>{p.name}</td><td>{p.sku}</td><td>{p.stock}{p.stock<5&&<small className="demo-low"> · Low</small>}</td><td>{money(p.price)}</td></tr>)}</tbody></table>:<table className="demo-table"><thead><tr><th>Invoice</th><th>Customer</th><th>Status</th><th>Total</th></tr></thead><tbody>{invoices.filter(i=>(i.id+" "+i.customer).toLowerCase().includes(query.toLowerCase())).map(i=><tr key={i.id}><td>{i.id}</td><td>{i.customer}</td><td>{i.status}</td><td>{money(i.total)}</td></tr>)}</tbody></table>}</div>
 {!(tab==="Inventory"?products.some(p=>(p.name+" "+p.sku).toLowerCase().includes(query.toLowerCase())):invoices.some(i=>(i.id+" "+i.customer).toLowerCase().includes(query.toLowerCase())))&&<p className="muted" role="status">No matching sample records.</p>}
 </section>
 </main>;
}
