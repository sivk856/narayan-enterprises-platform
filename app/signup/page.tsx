"use client";
import {useState} from "react";
import {useRouter} from "next/navigation";
import Link from "next/link";

export default function Signup(){
 const router=useRouter();
 const [fullName,setFullName]=useState("");
 const [businessName,setBusinessName]=useState("");
 const [email,setEmail]=useState("");
 const [mobile,setMobile]=useState("");
 const [password,setPassword]=useState("");
 const [error,setError]=useState("");
 const [busy,setBusy]=useState(false);
 async function submit(e:React.FormEvent){
  e.preventDefault();setBusy(true);setError("");
  try{
   const res=await fetch("/api/auth/signup",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({fullName,businessName,email,mobile,password})});
   const data=await res.json().catch(()=>({error:"Unexpected server response."}));
   if(!res.ok)throw new Error(data.error||"Unable to create account. Please try again.");
   router.replace("/dashboard");
  }catch(e){setError(e instanceof Error?e.message:"Unable to create account. Please try again.");}
  finally{setBusy(false);}
 }
 return <main className="wrap">
  <section className="hero">
   <span className="pill">Business account setup</span>
   <h1>Create your workspace</h1>
   <p>Register your owner account to start managing your business.</p>
  </section>
  <section className="card" style={{margin:"18px auto 14px",maxWidth:600}}>
   <form className="stack" onSubmit={submit}>
    <label htmlFor="fullName">Your full name
     <input id="fullName" name="name" autoComplete="name" value={fullName} onChange={e=>setFullName(e.target.value)} placeholder="Enter your full name" minLength={2} maxLength={100} required disabled={busy}/>
    </label>
    <label htmlFor="businessName">Business name
     <input id="businessName" name="organization" autoComplete="organization" value={businessName} onChange={e=>setBusinessName(e.target.value)} placeholder="Enter business name" minLength={2} maxLength={120} required disabled={busy}/>
    </label>
    <label htmlFor="email">Email address <span className="muted" style={{fontWeight:400}}>(optional if mobile is provided)</span>
     <input id="email" name="email" type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="name@example.com" maxLength={254} disabled={busy}/>
    </label>
    <label htmlFor="mobile">Mobile number <span className="muted" style={{fontWeight:400}}>(optional if email is provided)</span>
     <input id="mobile" name="tel" type="tel" autoComplete="tel" inputMode="tel" value={mobile} onChange={e=>setMobile(e.target.value)} placeholder="+91 98765 43210" maxLength={16} disabled={busy}/>
    </label>
    <label htmlFor="newPassword">Create password
     <input id="newPassword" name="new-password" type="password" autoComplete="new-password" minLength={10} maxLength={72} value={password} onChange={e=>setPassword(e.target.value)} placeholder="At least 10 characters" required disabled={busy}/>
    </label>
    <button className="cta" type="submit" disabled={busy}>{busy?"Creating workspace…":"Create business account"}</button>
    {error&&<p className="status-error" role="alert" aria-live="polite">{error}</p>}
   </form>
   <p className="muted" style={{fontSize:13,marginTop:18}}>Use a unique password. Your password is stored as a one-way hash on the server.</p>
   <p className="muted">Already registered? <Link href="/login">Sign in</Link></p>
  </section>
  <Link href="/">← Back to home</Link>
 </main>;
}
