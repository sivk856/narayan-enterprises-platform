import Link from "next/link";

const items = [
  ["Business Management","Customers, stock, billing, purchases and reports","/business","Core workspace"],
  ["Wedding & Event Booking","Capture event details, services and advances","/bookings","Booking module"],
  ["Customer Portal","Customer-facing account and order journey","/business","Preview"],
  ["WhatsApp SaaS","Messaging workflow and reply-rule preview","/whatsapp","Preview"],
  ["News & Blogging","Article drafting and publishing workspace","/news","Preview"],
  ["Online Tools Hub","Business calculators and utility tools","/tools","Preview"],
  ["Marketing Automation","Campaign planning and publishing calendar","/marketing","Preview"],
  ["AI Brand Studio","Brand identity and creative workspace","/brand","Preview"],
  ["Digital Catalog","Products, services and catalog presentation","/catalog","Preview"],
] as const;

export default function Home() {
  return (
    <main className="wrap">
      <section className="hero">
        <span className="pill">Development preview</span>
        <h1>M/S NARAYAN ENTERPRISES</h1>
        <p>One workspace for business operations, billing, inventory and customer services.</p>
        <p>Designed for mobile first, with a consistent experience across phones, tablets and desktops.</p>
        <div style={{display:"flex",flexWrap:"wrap",gap:10,marginTop:18}}>
          <Link className="cta" href="/login">Sign in <span aria-hidden="true">→</span></Link>
          <Link className="cta" href="/signup" style={{background:"transparent",borderColor:"rgba(255,255,255,.45)"}}>Create business account</Link>
        </div>
      </section>

      <div className="section-heading">
        <h2>Workspace modules</h2>
        <span className="muted">Choose where you want to work</span>
      </div>
      <section className="grid" aria-label="Application modules">
        {items.map(([name,desc,url,status],i)=>(
          <article className="card" key={name}>
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:8}}>
              <span className="muted" style={{fontSize:12,fontWeight:700}}>MODULE {String(i+1).padStart(2,"0")}</span>
              <span className="pill">{status}</span>
            </div>
            <h3 style={{marginTop:14}}>{name}</h3>
            <p className="muted">{desc}</p>
            <Link className="module-link" href={url}>Open module <span aria-hidden="true">→</span></Link>
          </article>
        ))}
      </section>
      <footer>
        Demo environment: use test data only until database migrations, access controls, backups and release checks are verified.
      </footer>
    </main>
  );
}
