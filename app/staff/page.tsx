"use client";

import Link from "next/link";
import {useEffect,useState} from "react";

type Member = {id:string;role:string;full_name:string;email:string|null;is_active:boolean;is_self:boolean};

export default function StaffPage() {
  const [members,setMembers] = useState<Member[]>([]);
  const [canEdit,setCanEdit] = useState(false);
  const [loading,setLoading] = useState(true);
  const [error,setError] = useState("");
  const [busy,setBusy] = useState("");
  const [notice,setNotice] = useState("");
  async function load() {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/business/staff",{cache:"no-store"});
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Staff list unavailable.");
      setMembers(data.members);
      setCanEdit(data.canEdit);
    } catch (err) {
      setError(err instanceof Error?err.message:"Staff list unavailable.");
    } finally {setLoading(false);}
  }
  useEffect(()=>{void load();},[]);
  async function change(member:Member,role:string) {
    if (!window.confirm("Change "+member.full_name+"'s role to "+role+"? Access updates immediately.")) return;
    setBusy(member.id);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/business/staff",{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({membershipId:member.id,role})});
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not update role.");
      setMembers(previous=>previous.map(m=>m.id===member.id?{...m,role:data.role}:m));
      setNotice("Staff role updated.");
    } catch(err) {setError(err instanceof Error?err.message:"Could not update role.");}
    finally {setBusy("");}
  }

  return <main className="dashboard-shell"><div className="dashboard-content">
    <Link href="/dashboard">← Dashboard</Link>
    <section className="card" style={{marginTop:16}}>
      <h1>Staff management</h1>
      <p className="muted">Review team access. Owners can update existing staff roles.</p>
      <button className="signout-button" disabled={loading||!!busy} onClick={load}>Refresh</button>
      {error&&<p className="status-error" role="alert">{error}</p>}
      {notice&&<p role="status">{notice}</p>}
      {loading?<p role="status">Loading staff…</p>:members.length===0&&!error?<p>No team members found.</p>:members.map(member=><article key={member.id} className="card" style={{marginTop:12}}>
        <strong>{member.full_name}{member.is_self?" (you)":""}</strong>
        <p className="muted">{member.email||"No email"} · {member.is_active?"Active":"Inactive"}</p>
        {canEdit&&!member.is_self&&member.role!=="OWNER"?
          <label>Role<select value={member.role} disabled={!!busy} onChange={e=>void change(member,e.target.value)}>
            <option value="ADMIN">Admin</option><option value="EMPLOYEE">Employee</option><option value="CASHIER">Cashier</option>
          </select></label>:<p>Role: {member.role}</p>}
      </article>)}
    </section>
    </div></main>;
}
