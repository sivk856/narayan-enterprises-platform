// Optional local E2E: requires Playwright and Chromium. Run with the built app started.
const {chromium}=require("playwright");
const assert=require("node:assert/strict");
(async()=>{
 const browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:["--no-sandbox"],headless:true});
 try{
 const page=await browser.newPage({viewport:{width:1024,height:768}});
 const errors=[];page.on("pageerror",e=>errors.push(e.message));
 const base=process.env.TEST_BASE_URL||"http://127.0.0.1:3035";
 await page.goto(base+"/whatsapp");
 await page.getByRole("heading",{name:"Sign in to the demo"}).waitFor();
 await page.getByRole("button",{name:"Sign in as demo admin"}).click();
 await page.getByRole("heading",{name:"Overview",exact:true}).waitFor();
 assert.equal(new URL(page.url()).pathname,"/demo/whatsapp");
 const nav=name=>page.getByRole("navigation",{name:"WhatsApp workspace"}).getByRole("button",{name,exact:true}).click();
 await nav("Automations");
 await page.getByLabel("Keyword",{exact:true}).fill("delivery");
 await page.getByLabel("Custom reply",{exact:true}).fill("Sample pickup is ready.");
 await page.getByRole("button",{name:"Save reply rule"}).click();
 await page.getByText("Sample pickup is ready.",{exact:true}).waitFor();
 await nav("AI assistant");
 await page.getByLabel("Enable simulated automated replies").check();
 await page.getByLabel("Sample enquiry").fill("delivery status");
 await page.getByRole("button",{name:"Preview response"}).click();
 await page.getByText("Sample pickup is ready.",{exact:true}).waitFor();
 await nav("Inbox");
 await page.getByLabel("Simulate incoming customer message").fill("delivery status");
 await page.getByRole("button",{name:"Receive sample message"}).click();
 await page.getByText("Sample pickup is ready.",{exact:true}).waitFor();
 await page.getByLabel("Reply type").selectOption("PDF");
 await page.getByLabel("Sample reply").fill("Sample invoice only");
 await page.getByRole("button",{name:"Add simulated reply"}).click();
 await page.getByText("[Sample PDF] Sample invoice only",{exact:true}).waitFor();
 await page.getByLabel("Simulate incoming customer message").fill("STOP");
 await page.getByRole("button",{name:"Receive sample message"}).click();
 assert.equal(await page.getByRole("button",{name:"Add simulated reply"}).isDisabled(),true);
 await nav("Contacts");
 await page.getByText("Opted out",{exact:true}).first().waitFor();
 await nav("Templates");
 await page.getByLabel("Name",{exact:true}).fill("Custom sample");
 await page.getByLabel("Custom message").fill("Hello {{name}}");
 await page.getByRole("button",{name:"Save draft"}).click();
 await page.getByText("Custom sample",{exact:true}).waitFor();
 await nav("Campaigns");
 await page.getByLabel("Message template").selectOption({label:"Custom sample · Draft"});
 assert.equal(await page.getByRole("button",{name:"Simulate campaign"}).isDisabled(),true);
 await page.getByLabel("Message template").selectOption({label:"Order confirmation · Sample approved"});
 await page.getByRole("button",{name:"Simulate campaign"}).click();
 await page.getByText("1 sample recipients · not sent",{exact:true}).waitFor();
 await nav("API setup");
 await page.getByText("Official provider connection",{exact:true}).waitFor();
 for(const width of [1024,768,390]){
  await page.setViewportSize({width,height:844});
  for(const tab of ["Overview","Inbox","Templates","Automations","AI assistant","Contacts","Campaigns","API setup"]){
   await nav(tab);
   const sizes=await page.evaluate(()=>({scroll:document.documentElement.scrollWidth,width:innerWidth}));
   assert.ok(sizes.scroll<=sizes.width+2,tab+" overflow at "+width+": "+JSON.stringify(sizes));
  }
 }
 await page.getByRole("button",{name:"Sign out",exact:true}).click();
 await page.getByRole("heading",{name:"Sign in to the demo"}).waitFor();
 await page.goto(base+"/demo/whatsapp");
 await page.getByRole("heading",{name:"Sign in to the demo"}).waitFor();
 await page.getByRole("button",{name:"Sign in as demo customer"}).click();
 await page.getByRole("heading",{name:"My customer dashboard",exact:true}).waitFor();
 assert.equal(new URL(page.url()).pathname,"/demo/customer");
 await page.getByText("DEMO-ORD-001",{exact:true}).waitFor();
 assert.equal(await page.getByText("DEMO-ORD-002",{exact:true}).count(),0);
 await page.getByRole("button",{name:"My invoices",exact:true}).click();
 await page.getByText("DEMO-INV-001",{exact:true}).waitFor();
 assert.equal(await page.getByText("DEMO-INV-002",{exact:true}).count(),0);
 await page.getByRole("button",{name:"Catalog",exact:true}).click();
 await page.getByRole("button",{name:"Create sample order",exact:true}).first().click();
 await page.getByText("DEMO-DRAFT-001",{exact:true}).waitFor();
 for(const width of [390,768,1024]){
  await page.setViewportSize({width,height:844});
  for(const tab of ["My orders","My invoices","Catalog","My account"]){
   await page.getByRole("button",{name:tab,exact:true}).click();
   const sizes=await page.evaluate(()=>({scroll:document.documentElement.scrollWidth,width:innerWidth}));
   assert.ok(sizes.scroll<=sizes.width+2,"customer "+tab+" overflow at "+width+": "+JSON.stringify(sizes));
  }
 }
 await page.goto(base+"/demo/whatsapp");
 await page.getByText("This panel requires the other demo role. Sign in with the matching account below.",{exact:true}).waitFor();
 await page.getByRole("button",{name:"Sign in as demo admin"}).click();
 await page.getByRole("heading",{name:"Overview",exact:true}).waitFor();
 await page.goto(base+"/demo");
 await page.getByRole("heading",{name:"Admin dashboard",exact:true}).waitFor();
 await page.getByRole("button",{name:"Orders",exact:true}).click();
 await page.getByText("DEMO-ORD-002",{exact:true}).waitFor();
 for(const width of [390,768,1024]){
  await page.setViewportSize({width,height:844});
  for(const tab of ["Inventory","Orders","Invoices","Customers"]){
   await page.getByRole("button",{name:tab,exact:true}).click();
   const sizes=await page.evaluate(()=>({scroll:document.documentElement.scrollWidth,width:innerWidth}));
   assert.ok(sizes.scroll<=sizes.width+2,"admin "+tab+" overflow at "+width+": "+JSON.stringify(sizes));
  }
 }
 await page.getByRole("button",{name:"Sign out / Switch role",exact:true}).click();
 await page.getByRole("heading",{name:"Sign in to the demo"}).waitFor();
 assert.deepEqual(errors,[]);
 console.log("PASS browser: login, rule, agent, inbox PDF preview, opt-out, template draft, campaign eligibility, API setup, 48 responsive tab checks, separate roles, own records, sample draft, switching and logout.");
 } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
