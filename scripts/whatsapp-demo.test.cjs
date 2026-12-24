const {test}=require("node:test");
const assert=require("node:assert/strict");
const ts=require("typescript");
const fs=require("node:fs");
function load(name){
 const code=ts.transpileModule(fs.readFileSync(name,"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2021,esModuleInterop:true}}).outputText;
 const mod={exports:{}};new Function("require","module","exports",code)(require,mod,mod.exports);return mod.exports;
}
const {matchReply,optedOut,canSimulateCampaign,previewAgent,renderTemplate}=load("lib/whatsapp-demo.ts");
const {authenticateDemo,createDemoSession,verifyDemoSession,demoDestination}=load("lib/demo-session.ts");
const {SignJWT,jwtVerify}=require("jose");
const {createHmac}=require("node:crypto");
const rule={id:"r",keyword:"book",reply:"Demo booking reply",enabled:true};
const contact={id:"c",name:"Sample A",consent:true,topic:"booking",handover:false,closed:false};
const tmpl={id:"t",name:"Confirmation",body:"Hi {{name}}",status:"Sample approved"};
test("enabled keyword rule matches case-insensitively",()=>assert.equal(matchReply([rule],"BOOK a service"),rule.reply));
test("disabled and blank rules never match",()=>assert.equal(matchReply([{...rule,enabled:false},{...rule,keyword:" "}],"book"),undefined));
test("opt-out keywords including Hindi",()=>{for(const word of ["STOP","Unsubscribe","opt-out","बंद करें"])assert.equal(optedOut(word),true);assert.equal(optedOut("bus stop"),false)});
test("only consented sample contacts and approved samples are eligible",()=>{assert.equal(canSimulateCampaign(contact,tmpl),true);assert.equal(canSimulateCampaign({...contact,consent:false},tmpl),false);assert.equal(canSimulateCampaign(contact,{...tmpl,status:"Draft"}),false)});
test("template preview replaces sample name",()=>assert.equal(renderTemplate(tmpl,contact),"Hi Sample A"));
test("agent routes escalation, opt-out, and fallback to team",()=>{for(const message of ["human agent","STOP","unmatched"])assert.equal(previewAgent(message,[rule],"Hours 10–6","Fallback").handover,true)});
test("agent answers configured rules and knowledge",()=>{assert.deepEqual(previewAgent("book event",[rule],"Hours 10–6","Fallback"),{text:rule.reply,handover:false});assert.equal(previewAgent("opening hours",[],"Hours 10–6","Fallback").text,"Hours 10–6")});
test("only public sample credentials select their corresponding role",()=>{
 const admin=authenticateDemo("demo-admin","AdminDemo2026"),customer=authenticateDemo("demo-user","UserDemo2026");
 assert.deepEqual(admin,{account:"demo-admin",role:"admin"});
 assert.deepEqual(customer,{account:"demo-user",role:"customer"});
 assert.equal(authenticateDemo("demo-user","AdminDemo2026"),null);
 assert.equal(authenticateDemo("sample","demo"),null);
 assert.equal(demoDestination(customer,"whatsapp"),"/demo/customer");
 assert.equal(demoDestination(admin,"https://invalid.example"),"/demo");
});
test("demo session is signed, narrow in scope, role-bound and distinct from business JWT",async()=>{
 process.env.JWT_SECRET="unit-test-only-secret-not-for-production-123456789";
 const identity={account:"demo-admin",role:"admin"};
 const token=await createDemoSession(identity);assert.deepEqual(await verifyDemoSession(token),identity);
 const customer={account:"demo-user",role:"customer"};
 assert.deepEqual(await verifyDemoSession(await createDemoSession(customer)),customer);
 await assert.rejects(createDemoSession({account:"demo-user",role:"admin"}));
 assert.equal(await verifyDemoSession(),null);assert.equal(await verifyDemoSession(token+"x"),null);
 const business=await new SignJWT({userId:"u",businessId:"b",role:"OWNER",fullName:"Sample"}).setProtectedHeader({alg:"HS256"}).setIssuedAt().setExpirationTime("1h").sign(Buffer.from(process.env.JWT_SECRET));
 assert.equal(await verifyDemoSession(business),null);
 await assert.rejects(jwtVerify(token,Buffer.from(process.env.JWT_SECRET)));
 const audience="narayan-synthetic-demo",key=createHmac("sha256",process.env.JWT_SECRET).update(audience).digest();
 const signed=(payload,subject,expiry)=>new SignJWT(payload).setSubject(subject).setProtectedHeader({alg:"HS256"}).setAudience(audience).setIssuer(audience).setIssuedAt().setExpirationTime(expiry).sign(key);
 assert.equal(await verifyDemoSession(await signed({scope:"synthetic-only",demoRole:"admin"},"demo-admin",Math.floor(Date.now()/1000)-10)),null);
 assert.equal(await verifyDemoSession(await signed({scope:"synthetic-only",demoRole:"admin"},"demo-user","1h")),null);
 assert.equal(await verifyDemoSession(await signed({scope:"synthetic-only"},"demo-admin","1h")),null);
 delete process.env.JWT_SECRET;assert.equal(await verifyDemoSession(token),null);await assert.rejects(createDemoSession(identity));
});
test("customer projection exposes only own sample orders/invoices and no inventory stock",()=>{
 const {adminDemoRecords,customerDemoRecords}=load("lib/demo-records.ts");
 const customer=customerDemoRecords("demo-user"),admin=adminDemoRecords();
 assert.equal(admin.orders.length,2);assert.equal(customer.orders.length,1);assert.equal(customer.orders[0].id,"DEMO-ORD-001");
 assert.equal(customer.invoices.length,1);assert.equal(customer.invoices[0].id,"DEMO-INV-001");
 assert.ok(customer.products.every(p=>!("stock" in p)));
 assert.doesNotMatch(JSON.stringify(customer),/sample-b|Sample customer B|DEMO-ORD-002|DEMO-INV-002/);
 assert.throws(()=>customerDemoRecords("demo-admin"));
});
