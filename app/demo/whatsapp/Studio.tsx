"use client";

import Link from "next/link";
import { useState } from "react";
import { canSimulateCampaign, optedOut, previewAgent, renderTemplate, type Contact, type Message, type Rule, type Template } from "../../../lib/whatsapp-demo";

const sections = ["Overview","Inbox","Templates","Automations","AI assistant","Contacts","Campaigns","API setup"] as const;
type Section = typeof sections[number];
const initialContacts: Contact[] = [
  { id:"c1", name:"Sample customer A", topic:"Order enquiry", consent:true, handover:false, closed:false },
  { id:"c2", name:"Sample customer B", topic:"Wedding booking", consent:true, handover:false, closed:false },
  { id:"c3", name:"Sample customer C", topic:"Service enquiry", consent:false, handover:true, closed:false },
];
const initialMessages: Message[] = [
  {id:"m1",contactId:"c1",from:"Customer",body:"Hello, can you tell me the store hours?"},
  {id:"m2",contactId:"c2",from:"Customer",body:"I would like to enquire about a wedding booking."},
  {id:"m3",contactId:"c3",from:"Customer",body:"Please connect me with a human agent."},
];
const initialRules: Rule[] = [
  {id:"r1",keyword:"price",reply:"Thanks for your enquiry. The sample team can share a quotation.",enabled:true},
  {id:"r2",keyword:"order",reply:"The sample team can help you check your order status.",enabled:true},
];
const initialTemplates: Template[] = [
  {id:"t1",name:"Order confirmation",body:"Hello {{name}}, your sample order is confirmed. Thank you!",status:"Sample approved"},
  {id:"t2",name:"Booking reminder",body:"Hello {{name}}, this is a reminder about your sample booking.",status:"Sample approved"},
];
const setup = [
  ["WhatsApp Business Account", "Connect a business-owned account through official onboarding."],
  ["Phone number ID", "Assign and verify a separate business sender."],
  ["Access token", "Store only on the server in an encrypted credential store."],
  ["Webhook", "Validate provider signatures and deduplicate incoming events."],
  ["Templates", "Use provider-approved templates and respect messaging policies."],
  ["Consent & opt-out", "Record opt-in and enforce opt-out before sending."],
];
const id = () => crypto.randomUUID();
export default function Studio(){
  const [section,setSection]=useState<Section>("Overview");
  const [contacts,setContacts]=useState(initialContacts);
  const [messages,setMessages]=useState(initialMessages);
  const [rules,setRules]=useState(initialRules);
  const [templates,setTemplates]=useState(initialTemplates);
  const [selected,setSelected]=useState("c1");
  const [query,setQuery]=useState("");
  const [draft,setDraft]=useState("");
  const [incoming,setIncoming]=useState("order status");
  const [attachment,setAttachment]=useState("Text");
  const [keyword,setKeyword]=useState("");
  const [reply,setReply]=useState("");
  const [templateName,setTemplateName]=useState("");
  const [templateBody,setTemplateBody]=useState("");
  const [agentOn,setAgentOn]=useState(false);
  const [knowledge,setKnowledge]=useState("Sample showroom hours: 10 AM to 6 PM. Bookings are subject to availability.");
  const [fallback,setFallback]=useState("Thank you. The sample team will review your enquiry.");
  const [agentTest,setAgentTest]=useState("What are your opening hours?");
  const [agentResult,setAgentResult]=useState("");
  const [campaignTemplate,setCampaignTemplate]=useState("t1");
  const [campaigns,setCampaigns]=useState<{name:string; recipients:number}[]>([]);
  const [notice,setNotice]=useState("");
  const [audit,setAudit]=useState<string[]>(["Demo workspace opened"]);
  const contact=contacts.find(c=>c.id===selected)!;
  const template=templates.find(t=>t.id===campaignTemplate);
  const eligible=template?contacts.filter(c=>canSimulateCampaign(c,template)):[];
  function change(s:Section){setSection(s);setNotice("");}
  function record(text:string){setNotice(text);setAudit(prev=>[text,...prev].slice(0,20));}
  function updateContact(contactId:string, patch:Partial<Contact>){setContacts(prev=>prev.map(c=>c.id===contactId?{...c,...patch}:c));}
  function addMessage(contactId:string,from:Message["from"],body:string){setMessages(prev=>[...prev,{id:id(),contactId,from,body}]);}
  function receive(){
    const body=incoming.trim(); if(!body)return;
    addMessage(selected,"Customer",body);setIncoming("");
    if(optedOut(body)){updateContact(selected,{consent:false,handover:true,closed:false});record("Opt-out recorded. Automation stopped.");return;}
    updateContact(selected,{closed:false});
    if(!contact.consent||contact.handover||!agentOn){record("Sample incoming message added. Team review required.");return;}
    const result=previewAgent(body,rules,knowledge,fallback);
    addMessage(selected,"Assistant",result.text);
    if(result.handover)updateContact(selected,{handover:true});
    record(result.handover?"Assistant escalated to team.":"Sample automated reply generated.");
  }
  function send(){
    if(contact.closed||!contact.consent||(!draft.trim()&&attachment==="Text"))return;
    const body=(attachment==="Text"?"":`[Sample ${attachment}] `)+draft.trim();
    addMessage(selected,"Team",body);setDraft("");setAttachment("Text");record("Sample reply added. Nothing was transmitted.");
  }
  return <main className="wa-shell">
    <header className="wa-top"><Link className="brand" href="/demo" prefetch={false}><span className="brand-mark">N</span><span><strong>Narayan Enterprises</strong><small>Sample workspace</small></span></Link><form method="post" action="/api/demo/session"><button className="wa-secondary" name="action" value="logout">Sign out</button></form></header>
    <div className="wa-layout">
      <aside className="wa-sidebar"><div className="wa-side-title"><span className="wa-logo" aria-hidden="true">W</span><div><strong>WhatsApp Studio</strong><small>Simulation only</small></div></div>
        <nav aria-label="WhatsApp workspace">{sections.map(s=><button key={s} className={section===s?"wa-nav active":"wa-nav"} aria-current={section===s?"page":undefined} onClick={()=>change(s)}>{s}</button>)}</nav>
        <Link className="wa-back" href="/demo" prefetch={false}>← Business overview</Link>
      </aside>
      <div className="wa-main"><div className="wa-heading"><div><p className="wa-kicker">WhatsApp workspace</p><h1>{section}</h1></div><span className="wa-status"><span/> Not connected</span></div>
      <p className="wa-notice">Demo only · fictional records · no messages, Meta API calls or charges. Changes reset when you reload.</p>
      {notice&&<p role="status" className="wa-feedback">{notice}</p>}
      {section==="Overview"&&<>
        <div className="wa-metrics">
          <article><small>Open conversations</small><strong>{contacts.filter(c=>!c.closed).length}</strong><span>Sample inbox</span></article>
          <article><small>Consented contacts</small><strong>{contacts.filter(c=>c.consent).length}</strong><span>Eligible recipients</span></article>
          <article><small>Enabled rules</small><strong>{rules.filter(r=>r.enabled).length}</strong><span>Keyword responses</span></article>
          <article><small>Assistant replies</small><strong>{messages.filter(m=>m.from==="Assistant").length}</strong><span>Simulated only</span></article>
        </div>
        <div className="wa-grid"><section className="wa-card"><h2>Conversations</h2>{contacts.map(c=><button key={c.id} className="wa-contact" onClick={()=>{setSelected(c.id);change("Inbox")}}><span className="wa-avatar">{c.name.slice(-1)}</span><span><b>{c.name}</b><small>{c.topic}</small></span><span className="wa-tag">{c.closed?"Closed":c.handover?"Team":"Open"}</span></button>)}<button className="wa-primary" onClick={()=>change("Inbox")}>Open inbox</button></section>
        <section className="wa-card"><h2>Workspace activity</h2>{audit.map((a,i)=><p className="wa-activity" key={i}>{a}</p>)}<button className="wa-secondary" onClick={()=>change("API setup")}>Connection requirements</button></section></div>
      </>}
      {section==="Inbox"&&<div className="wa-inbox"><section className="wa-card wa-list"><h2>Conversations</h2><label>Search<input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Name or topic"/></label>{contacts.filter(c=>(c.name+" "+c.topic).toLowerCase().includes(query.toLowerCase())).map(c=><button key={c.id} className={"wa-contact "+(selected===c.id?"selected":"")} onClick={()=>{setSelected(c.id);setDraft("");setNotice("")}}><span className="wa-avatar">{c.name.slice(-1)}</span><span><b>{c.name}</b><small>{c.topic}</small></span></button>)}</section>
      <section className="wa-card wa-chat"><div className="wa-chat-head"><div><h2>{contact.name}</h2><small>{contact.consent?"Consent granted":"Opted out / no consent"} · {contact.handover?"Team handover":"Assistant available"}</small></div><button className="wa-secondary" onClick={()=>{updateContact(selected,{closed:!contact.closed});record(contact.closed?"Conversation reopened.":"Conversation closed.")}}>{contact.closed?"Reopen":"Close"}</button></div>
      <div className="wa-messages" aria-label="Conversation messages">{messages.filter(m=>m.contactId===selected).map(m=><div key={m.id} className={"wa-message "+(m.from==="Customer"?"customer":"team")}><small>{m.from}</small><p>{m.body}</p></div>)}</div>
      <div className="wa-row"><button className="wa-secondary" onClick={()=>{updateContact(selected,{handover:!contact.handover});record(contact.handover?"Returned to assistant simulation.":"Assigned to sample team.")}}>{contact.handover?"Return to assistant":"Assign to team"}</button></div>
      <form className="wa-form" onSubmit={e=>{e.preventDefault();send()}}><label>Reply type<select value={attachment} onChange={e=>setAttachment(e.target.value)}>{["Text","Photo","Video","PDF","Audio"].map(t=><option key={t}>{t}</option>)}</select></label><label>Sample reply<textarea rows={2} value={draft} onChange={e=>setDraft(e.target.value)} maxLength={1500} placeholder="Use fictional text only"/></label><button className="wa-primary" disabled={contact.closed||!contact.consent||(!draft.trim()&&attachment==="Text")}>Add simulated reply</button></form>
      <form className="wa-form wa-test" onSubmit={e=>{e.preventDefault();receive()}}><label>Simulate incoming customer message<input value={incoming} onChange={e=>setIncoming(e.target.value)} maxLength={1000} placeholder="Try 'order' or 'STOP'"/></label><button className="wa-secondary" disabled={!incoming.trim()}>Receive sample message</button></form>
      </section></div>}
      {section==="Templates"&&<div className="wa-grid"><section className="wa-card"><h2>Message templates</h2>{templates.map(t=><article className="wa-record" key={t.id}><div className="wa-row"><b>{t.name}</b><span className="wa-tag">{t.status}</span></div><p>{t.body}</p><small>Preview: {renderTemplate(t,contact)}</small></article>)}</section><section className="wa-card"><h2>Create template draft</h2><form className="wa-form" onSubmit={e=>{e.preventDefault();if(!templateName.trim()||!templateBody.trim())return;setTemplates(v=>[...v,{id:id(),name:templateName.trim(),body:templateBody.trim(),status:"Draft"}]);setTemplateName("");setTemplateBody("");record("Template draft created.")}}><label>Name<input required maxLength={80} value={templateName} onChange={e=>setTemplateName(e.target.value)}/></label><label>Custom message<textarea required rows={5} maxLength={1000} value={templateBody} onChange={e=>setTemplateBody(e.target.value)}/></label><small>Use {"{{name}}"} for a sample customer. Drafts are not approved for campaigns.</small><button className="wa-primary">Save draft</button></form></section></div>}
      {section==="Automations"&&<div className="wa-grid"><section className="wa-card"><h2>Reply rules</h2>{rules.length===0&&<p>No rules yet.</p>}{rules.map(r=><article className="wa-record" key={r.id}><div className="wa-row"><b>{r.keyword}</b><span className="wa-tag">{r.enabled?"Enabled":"Disabled"}</span></div><p>{r.reply}</p><div className="wa-row"><button className="wa-secondary" onClick={()=>{setRules(v=>v.map(x=>x.id===r.id?{...x,enabled:!x.enabled}:x));record("Rule updated.")}}>{r.enabled?"Disable":"Enable"}</button><button className="wa-secondary" onClick={()=>{setRules(v=>v.filter(x=>x.id!==r.id));record("Rule removed.")}}>Remove</button></div></article>)}</section><section className="wa-card"><h2>Create a rule</h2><form className="wa-form" onSubmit={e=>{e.preventDefault();if(!keyword.trim()||!reply.trim())return;setRules(v=>[{id:id(),keyword:keyword.trim(),reply:reply.trim(),enabled:true},...v]);setKeyword("");setReply("");record("Keyword rule saved.")}}><label>Keyword<input required maxLength={80} value={keyword} onChange={e=>setKeyword(e.target.value)} placeholder="e.g. delivery"/></label><label>Custom reply<textarea required rows={4} maxLength={1000} value={reply} onChange={e=>setReply(e.target.value)}/></label><button className="wa-primary">Save reply rule</button></form><p className="wa-muted">Enable the assistant and simulate an incoming message in Inbox to try your rules.</p></section></div>}
      {section==="AI assistant"&&<div className="wa-grid"><section className="wa-card"><h2>Assistant configuration</h2><p className="wa-muted">Rule-based assistant preview. No external AI model is connected.</p><label className="wa-toggle"><input type="checkbox" checked={agentOn} onChange={e=>{setAgentOn(e.target.checked);record(e.target.checked?"Assistant simulation enabled.":"Assistant simulation disabled.")}}/> Enable simulated automated replies</label><div className="wa-form"><label>Sample business knowledge<textarea maxLength={1800} rows={5} value={knowledge} onChange={e=>setKnowledge(e.target.value)}/></label><label>Fallback response<textarea maxLength={1000} rows={3} value={fallback} onChange={e=>setFallback(e.target.value)}/></label></div><p className="wa-muted">Requests for a human or unmatched enquiries are handed to the sample team.</p></section><section className="wa-card"><h2>Test assistant</h2><form className="wa-form" onSubmit={e=>{e.preventDefault();const result=previewAgent(agentTest,rules,knowledge,fallback);setAgentResult(result.text+(result.handover?" · Team handover":""));}}><label>Sample enquiry<input required maxLength={1000} value={agentTest} onChange={e=>setAgentTest(e.target.value)}/></label><button className="wa-primary">Preview response</button></form>{agentResult&&<p role="status" className="wa-feedback">{agentResult}</p>}</section></div>}
      {section==="Contacts"&&<section className="wa-card"><h2>Sample consent management</h2><p className="wa-muted">Change fictional permissions here to test campaign and reply restrictions.</p>{contacts.map(c=><article className="wa-record" key={c.id}><div className="wa-row"><div><b>{c.name}</b><p>{c.topic}</p></div><span className="wa-tag">{c.consent?"Opted in":"Opted out"}</span><button className="wa-secondary" onClick={()=>{updateContact(c.id,{consent:!c.consent});record("Sample contact consent updated.")}}>{c.consent?"Revoke sample consent":"Grant sample consent"}</button></div></article>)}</section>}
      {section==="Campaigns"&&<div className="wa-grid"><section className="wa-card"><h2>Campaign simulation</h2><form className="wa-form" onSubmit={e=>{e.preventDefault();if(!template||!eligible.length)return;setCampaigns(v=>[{name:template.name,recipients:eligible.length},...v]);record(`Campaign preview created for ${eligible.length} consented sample contacts.`)}}><label>Message template<select value={campaignTemplate} onChange={e=>setCampaignTemplate(e.target.value)}>{templates.map(t=><option value={t.id} key={t.id}>{t.name} · {t.status}</option>)}</select></label><p>{eligible.length} eligible sample recipients. Drafts and opted-out contacts are excluded.</p><button className="wa-primary" disabled={!eligible.length}>Simulate campaign</button></form></section><section className="wa-card"><h2>Simulation history</h2>{campaigns.length===0?<p>No campaign previews yet.</p>:campaigns.map((c,i)=><article key={i} className="wa-record"><b>{c.name}</b><p>{c.recipients} sample recipients · not sent</p></article>)}</section></div>}
      {section==="API setup"&&<section className="wa-card"><h2>Official provider connection</h2><p className="wa-muted">Live connection is disabled. Do not enter tokens, passwords, phone numbers or real customer data into this demo.</p>{setup.map(([name,description])=><article className="wa-record" key={name}><div className="wa-row"><b>{name}</b><span className="wa-tag">Not connected</span></div><p>{description}</p></article>)}</section>}
      </div>
    </div>
  </main>;
}
