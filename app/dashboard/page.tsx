"use client";
import {useEffect,useState} from "react";
import {useRouter} from "next/navigation";
import Link from "next/link";

type Me={authenticated:boolean,user?:{fullName:string},businessId?:string,role?:string};
const groups=[
 {title:"Daily operations",items:[["Customers","/customers"],["Inventory","/inventory"],["Invoices","/invoices"],["Payments","/payments"],["Purchases","/purchases"],["Suppliers","/suppliers"]]},
 {title:"Finance & oversight",items:[["Expenses","/expenses"],["Refunds & returns","/refunds"],["Business reports","/reports"],["Super Admin","/admin"]]},
 {title:"Other workspaces",items:[["Business preview","/business"],["Event bookings","/bookings"],["Digital catalog","/catalog"],["News & blog","/news"],["Online tools","/tools"],["Marketing","/marketing"],["Brand Studio","/brand"],["WhatsApp","/whatsapp"]]}
] as const;

export default function Dashboard(){
 const router=useRouter();
 const [me,setMe]=useState<Me|null>(null);
 const [error,setError]=useState("");
 const [loading,setLoading]=useState(true);
 const [loggingOut,setLoggingOut]=useState(false);
 useEffect(()=>{
  let active=true;
  fetch("/api/auth/me",{cache:"no-store"}).then(async r=>{
   if(r.status===401||r.status===403){router.replace("/login");return null}
   if(!r.ok)throw new Error("Workspace could not be loaded.");
   return r.json();
  }).then(x=>{if(active&&x)setMe(x)}).catch(()=>{if(active)setError("We could not load your workspace. Check your connection and try again.");}).finally(()=>{if(active)setLoading(false)});
  return()=>{active=false};
 },[router]);
 async function logout(){
  setLoggingOut(true);
  try{await fetch("/api/auth/logout",{method:"POST"});}finally{router.replace("/login");}
 }
 if(loading)return <main className="wrap"><section className="card" aria-live="polite"><h2>Loading your workspace…</h2><p className="muted">Checking your secure session.</p></section></main>;
 if(error||!me)return <main className="wrap"><section className="card"><h2>Workspace unavailable</h2><p className="status-error" role="alert">{error||"Please sign in to continue."}</p><Link className="cta" href="/login">Return to sign in</Link></section></main>;
 return <main className="wrap">
  <section className="hero">
   <span className="pill">Authenticated workspace</span>
   <h1>Welcome, {me.user?.fullName||"Business owner"}</h1>
   <p>Your business workspace is ready for testing.</p>
   <div style={{display:"flex",gap:10,flexWrap:"wrap",alignItems:"center",marginTop:18}}>
    <span style={{color:"rgba(255,255,255,.82)"}}>Role: {me.role||"Member"}</span>
    <button className="cta" onClick={logout} disabled={loggingOut}>{loggingOut?"Signing out…":"Sign out"}</button>
   </div>
  </section>
  {groups.map(group=><section key={group.title}>
   <div className="section-heading"><h2>{group.title}</h2></div>
   <div className="grid">
    {group.items.map(([label,href])=><article className="card" key={href}>
     <h3>{label}</h3><Link className="module-link" href={href}>Open workspace <span aria-hidden="true">→</span></Link>
    </article>)}
   </div>
  </section>)}
  <footer>Testing environment only. Use sample records until database migrations, permissions, backups and production checks are verified.</footer>
 </main>;
}
