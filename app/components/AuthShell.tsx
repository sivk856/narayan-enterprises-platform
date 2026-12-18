"use client";
import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";

export function AuthShell({ title, description, children }: {title:string;description:string;children:ReactNode}) {
 return <main className="auth-shell">
   <header className="auth-header"><Link className="brand" href="/"><span className="brand-mark" aria-hidden="true">N</span><span><strong>Narayan Enterprises</strong><small>Business workspace</small></span></Link><Link className="nav-link" href="/">← Home</Link></header>
   <div className="auth-layout">
    <aside className="auth-intro"><h2>Manage your business in one place.</h2><ul><li>Inventory and billing</li><li>Customers and service bookings</li><li>Reports and daily operations</li></ul><p>Development preview — use sample data only.</p></aside>
    <section className="auth-form card" aria-labelledby="auth-title"><h1 id="auth-title">{title}</h1><p className="muted">{description}</p>{children}</section>
   </div>
 </main>;
}

export function GoogleSignIn() {
 const [configured,setConfigured]=useState<boolean|null>(null);
 const [message,setMessage]=useState("");
 useEffect(()=>{
   const error=new URLSearchParams(window.location.search).get("error");
   if(error==="google_unavailable")setMessage("Google sign-in is not configured. Use another sign-in method.");
   if(error==="google_auth_failed")setMessage("Google sign-in could not be completed. Try again or use another method.");
   let active=true;
   fetch("/api/auth/providers",{cache:"no-store"}).then(r=>{if(!r.ok)throw Error();return r.json()}).then(data=>{if(active)setConfigured(data.google===true)}).catch(()=>{if(active)setConfigured(false)});
   return()=>{active=false};
 },[]);
 return <div className="provider-block">
   {configured===true?<a className="provider-button" href="/api/auth/google/start"><span aria-hidden="true" className="google-letter">G</span> Continue with Google</a>:<button type="button" className="provider-button" disabled>{configured===null?"Checking Google sign-in…":"Google sign-in unavailable"}</button>}
   {message&&<p className="status-error" role="alert">{message}</p>}
   {configured===false&&!message&&<p className="muted provider-note">Google sign-in is not enabled for this preview.</p>}
 </div>;
}
