const { test } = require("node:test");
const assert = require("node:assert/strict");
const base=process.env.TEST_BASE_URL||"http://127.0.0.1:3035";
const request=(path,options={})=>fetch(base+path,{redirect:"manual",...options});
const login=(body,origin=base,cookie)=>request("/api/demo/session",{method:"POST",headers:{Origin:origin,"Content-Type":"application/x-www-form-urlencoded",...(cookie?{Cookie:cookie}:{})},body:new URLSearchParams(body)});
const admin={account:"demo-admin",code:"AdminDemo2026"};
const customer={account:"demo-user",code:"UserDemo2026"};
function demoCookie(r,location){
 assert.equal(r.status,303);assert.equal(r.headers.get("location"),location);
 const set=r.headers.get("set-cookie");assert.match(set,/ne_demo_session=/);assert.match(set,/HttpOnly/i);assert.match(set,/Secure/i);assert.match(set,/SameSite=Lax/i);
 return set.split(";")[0];
}
test("unauthenticated demo pages redirect and do not return sample records",async()=>{
 for(const p of ["/demo","/demo/whatsapp","/demo/customer"]){
  const r=await request(p);assert.ok([303,307,308].includes(r.status),p+" "+r.status);assert.match(r.headers.get("location"),/\/demo\/sign-in/);assert.doesNotMatch(await r.text(),/DEMO-INV-001|DEMO-ORD-001|Sample customer A/);assert.match(r.headers.get("cache-control"),/no-store/);
 }
});
test("demo login validates credentials, origin and server-chosen role",async()=>{
 assert.equal((await login(admin,"https://invalid.example")).status,403);
 for(const wrong of [{...admin,code:"invalid"},{...customer,code:admin.code},{account:"sample",code:"demo"}]){
  const invalid=await login(wrong);assert.equal(invalid.status,303);assert.match(invalid.headers.get("location"),/error=invalid/);assert.equal(invalid.headers.get("set-cookie"),null);
 }
 demoCookie(await login({...customer,next:"whatsapp",role:"admin"}),"/demo/customer");
 demoCookie(await login({...admin,next:"https://invalid.example"}),"/demo");
});
test("demo admin can view fictional admin records only",async()=>{
 const cookie=demoCookie(await login({...admin,next:"whatsapp"}),"/demo/whatsapp");
 for(const [p,needle] of [["/demo","Admin dashboard"],["/demo/whatsapp","WhatsApp Studio"]]){
  const r=await request(p,{headers:{Cookie:cookie}});assert.equal(r.status,200);assert.match(await r.text(),new RegExp(needle));assert.match(r.headers.get("cache-control"),/no-store/);
 }
 const r=await request("/demo",{headers:{Cookie:cookie}});const markup=await r.text();assert.match(markup,/DEMO-INV-002/);assert.match(markup,/DEMO-ORD-002/);
 const deny=await request("/demo/customer",{headers:{Cookie:cookie}});assert.equal(deny.status,307);assert.match(deny.headers.get("location"),/error=role/);
});
test("demo customer can see their own sample order and never other demo customers",async()=>{
 const cookie=demoCookie(await login(customer),"/demo/customer");
 const r=await request("/demo/customer",{headers:{Cookie:cookie}});assert.equal(r.status,200);assert.match(r.headers.get("cache-control"),/no-store/);
 const html=await r.text();assert.match(html,/My customer dashboard/);assert.match(html,/DEMO-ORD-001/);assert.match(html,/DEMO-INV-001/);
 assert.doesNotMatch(html,/DEMO-ORD-002|DEMO-INV-002|Sample customer B|customerId/);
 for(const p of ["/demo","/demo/whatsapp"]){
  const res=await request(p,{headers:{Cookie:cookie}});assert.equal(res.status,307);assert.match(res.headers.get("location"),/error=role/);assert.doesNotMatch(await res.text(),/DEMO-INV-002|Sample customer B/);
 }
 const forged=await request("/demo/customer",{headers:{Cookie:cookie+"x"}});assert.equal(forged.status,307);
 const out=await login({action:"logout"},base,cookie);assert.equal(out.status,303);assert.match(out.headers.get("set-cookie"),/Max-Age=0/i);assert.equal((await request("/demo/customer")).status,307);
});
test("neither demo role grants real business or super-admin access",async()=>{
 for(const identity of [admin,customer]){
  const cookie=demoCookie(await login(identity),identity===admin?"/demo":"/demo/customer");
  const wrongBusinessCookie=cookie.replace("ne_demo_session=","ne_session=");
  for(const path of ["/dashboard","/admin","/inventory","/bookings","/invoices","/business","/reports"]){
   const r=await request(path,{headers:{Cookie:cookie+"; "+wrongBusinessCookie}});assert.equal(r.status,307,path);assert.match(r.headers.get("location"),/\/login/);
  }
  for(const path of ["/api/auth/me","/api/business/products","/api/business/invoices","/api/business/customers","/api/business/bookings","/api/super-admin/overview"]){
   const r=await request(path,{headers:{Cookie:cookie+"; "+wrongBusinessCookie}});assert.equal(r.status,401,path);assert.match(r.headers.get("cache-control"),/no-store/);
  }
 }
});
test("legacy recovery fails closed and provider status is non-secret",async()=>{
 const reset=await request("/api/auth/password-reset",{method:"POST",headers:{"Content-Type":"application/json"},body:"{}"});assert.equal(reset.status,503);
 const provider=await request("/api/auth/providers");assert.equal(provider.status,200);const status=await provider.json();assert.deepEqual(Object.keys(status),["google"]);assert.equal(typeof status.google,"boolean");
});
