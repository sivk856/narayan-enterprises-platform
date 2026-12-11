"use client";
import {useState} from "react";
import {useRouter} from "next/navigation";
import Link from "next/link";

export default function Login(){
 const router=useRouter();
 const [identity,setIdentity]=useState("");
 const [password,setPassword]=useState("");
 const [error,setError]=useState("");
 const [busy,setBusy]=useState(false);
 async function submit(e:React.FormEvent){
  e.preventDefault();setBusy(true);setError("");
  try{
   const res=await fetch("/api/auth/login",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({identity,password})});
   const data=await res.json().catch(()=>({error:"Unexpected server response."}));
   if(!res.ok)throw new Error(data.error||"Unable to sign in. Please try again.");
   router.replace("/dashboard");
  }catch(e){setError(e instanceof Error?e.message:"Unable to sign in. Please try again.");}
  finally{setBusy(false);}
 }
 return <main className="wrap">
  <section className="hero">
   <span className="pill">Secure sign in</span>
   <h1>Welcome back</h1>
   <p>Sign in to continue to your Narayan Enterprises workspace.</p>
  </section>
  <section className="card" style={{margin:"18px auto 14px",maxWidth:560}}>
   <form className="stack" onSubmit={submit}>
    <label htmlFor="identity">Email address or mobile number
     <input id="identity" name="identity" autoComplete="username" inputMode="email" value={identity} onChange={e=>setIdentity(e.target.value)} placeholder="Enter email or mobile" required disabled={busy}/>
    </label>
    <label htmlFor="password">Password
     <input id="password" name="password" type="password" autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="Enter your password" required disabled={busy}/>
    </label>
    <button className="cta" type="submit" disabled={busy}>{busy?"Signing in…":"Sign in"}</button>
    {error&&<p className="status-error" role="alert" aria-live="polite">{error}</p>}
   </form>
   <p className="muted" style={{marginTop:18}}>New to Narayan Enterprises? <Link href="/signup">Create a business account</Link></p>
  </section>
  <Link href="/">← Back to home</Link>
 </main>;
}
