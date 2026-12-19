const {test}=require("node:test");
const assert=require("node:assert/strict");
const ts=require("typescript");
const fs=require("node:fs");
function load(name){
 const code=ts.transpileModule(fs.readFileSync(name,"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2021,esModuleInterop:true}}).outputText;
 const mod={exports:{}};new Function("require","module","exports",code)(require,mod,mod.exports);return mod.exports;
}
const {matchReply,optedOut,canSimulateCampaign,previewAgent,renderTemplate}=load("lib/whatsapp-demo.ts");
const {createDemoSession,verifyDemoSession}=load("lib/demo-session.ts");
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
test("demo session is signed, narrow in scope and distinct from business JWT",async()=>{
 process.env.JWT_SECRET="unit-test-only-secret-not-for-production-123456789";
 const token=await createDemoSession();assert.equal(await verifyDemoSession(token),true);
 assert.equal(await verifyDemoSession(),false);assert.equal(await verifyDemoSession(token+"x"),false);
 const business=await new SignJWT({userId:"u",businessId:"b",role:"OWNER",fullName:"Sample"}).setProtectedHeader({alg:"HS256"}).setIssuedAt().setExpirationTime("1h").sign(Buffer.from(process.env.JWT_SECRET));
 assert.equal(await verifyDemoSession(business),false);
 await assert.rejects(jwtVerify(token,Buffer.from(process.env.JWT_SECRET)));
 const audience="narayan-synthetic-demo",key=createHmac("sha256",process.env.JWT_SECRET).update(audience).digest();
 const expired=await new SignJWT({scope:"synthetic-only"}).setProtectedHeader({alg:"HS256"}).setAudience(audience).setIssuer(audience).setIssuedAt().setExpirationTime(Math.floor(Date.now()/1000)-10).sign(key);
 assert.equal(await verifyDemoSession(expired),false);
 delete process.env.JWT_SECRET;assert.equal(await verifyDemoSession(token),false);await assert.rejects(createDemoSession());
});
