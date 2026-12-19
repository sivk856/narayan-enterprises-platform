import Link from "next/link";
export const dynamic = "force-dynamic";
export default async function DemoSignIn({searchParams}:{searchParams:Promise<{ next?: string; error?: string }>}) {
  const params=await searchParams;
  return <main className="wrap" style={{maxWidth:590,paddingTop:48}}>
    <Link className="brand" href="/"><span className="brand-mark">N</span><span><strong>Narayan Enterprises</strong><small>Demo workspace</small></span></Link>
    <section className="card" style={{marginTop:24}}>
      <h1>Sign in to the demo</h1>
      <p className="muted">Use the public sample account below. No personal details, real business data, payments or WhatsApp messages are used.</p>
      <form action="/api/demo/session" method="post" className="stack">
        <input type="hidden" name="next" value={params.next==="whatsapp"?"whatsapp":"overview"}/>
        <label>Sample account<input name="account" defaultValue="sample" autoComplete="off" required maxLength={32}/></label>
        <label>Demo access code<input name="code" defaultValue="demo" autoComplete="off" required maxLength={32}/></label>
        {params.error&&<p role="alert" className="status-error">{params.error==="unavailable"?"Demo sign-in is temporarily unavailable.":"Use sample and demo to enter this fictional workspace."}</p>}
        <button className="cta">Sign in to sample workspace</button>
      </form>
      <p className="muted">For an actual business account, <Link href="/login">use business sign-in</Link>.</p>
    </section>
  </main>;
}
