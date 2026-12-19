const { test } = require("node:test");
const assert = require("node:assert/strict");
const base=process.env.TEST_BASE_URL||"http://127.0.0.1:3035";
const request=(path,options={})=>fetch(base+path,{redirect:"manual",...options});
const login=(body,origin=base,cookie)=>request("/api/demo/session",{method:"POST",headers:{Origin:origin,"Content-Type":"application/x-www-form-urlencoded",...(cookie?{Cookie:cookie}:{})},body:new URLSearchParams(body)});
test("unauthenticated demo pages redirect and do not return sample records",async()=>{
 for(const p of ["/demo","/demo/whatsapp"]){
  const r=await request(p);assert.ok([303,307,308].includes(r.status),p+" "+r.status);assert.match(r.headers.get("location"),/\/demo\/sign-in/);assert.doesNotMatch(await r.text(),/DEMO-INV-001|Sample customer A/);assert.match(r.headers.get("cache-control"),/no-store/);
 }
});
test("demo login validates input, blocks cross-origin and sets scoped secure cookie",async()=>{
 assert.equal((await login({account:"sample",code:"demo"},"https://invalid.example")).status,403);
 const invalid=await login({account:"sample",code:"invalid"});assert.equal(invalid.status,303);assert.match(invalid.headers.get("location"),/error=invalid/);assert.equal(invalid.headers.get("set-cookie"),null);
 const signIn=await login({account:"sample",code:"demo",next:"whatsapp"});
 assert.equal(signIn.status,303);assert.equal(signIn.headers.get("location"),"/demo/whatsapp");
 const set=signIn.headers.get("set-cookie");assert.match(set,/ne_demo_session=/);assert.match(set,/HttpOnly/i);assert.match(set,/Secure/i);assert.match(set,/SameSite=Lax/i);
 const cookie=set.split(";")[0];
 for(const [p,needle] of [["/demo","DEMO-001"],["/demo/whatsapp","WhatsApp Studio"]]){
  const r=await request(p,{headers:{Cookie:cookie}});assert.equal(r.status,200);assert.match(await r.text(),new RegExp(needle));assert.match(r.headers.get("cache-control"),/no-store/);
 }
 const tampered=await request("/demo",{headers:{Cookie:cookie+"x"}});assert.equal(tampered.status,307);
 for(const path of ["/dashboard","/admin","/inventory","/bookings","/invoices","/business","/reports"]){
  const r=await request(path,{headers:{Cookie:cookie}});assert.equal(r.status,307,path);assert.match(r.headers.get("location"),/\/login/);
 }
 for(const path of ["/api/auth/me","/api/business/products","/api/business/invoices","/api/business/customers","/api/business/bookings","/api/super-admin/overview"]){
  const r=await request(path,{headers:{Cookie:cookie}});assert.equal(r.status,401,path);assert.match(r.headers.get("cache-control"),/no-store/);
 }
 const out=await login({action:"logout"},base,cookie);assert.equal(out.status,303);assert.match(out.headers.get("set-cookie"),/Max-Age=0/i);assert.equal((await request("/demo")).status,307);
});
test("legacy recovery fails closed and provider status is non-secret",async()=>{
 const reset=await request("/api/auth/password-reset",{method:"POST",headers:{"Content-Type":"application/json"},body:"{}"});assert.equal(reset.status,503);
 const provider=await request("/api/auth/providers");assert.equal(provider.status,200);const status=await provider.json();assert.deepEqual(Object.keys(status),["google"]);assert.equal(typeof status.google,"boolean");
});
