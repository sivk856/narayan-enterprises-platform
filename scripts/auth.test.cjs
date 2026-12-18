const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const crypto = require('node:crypto');
const ts = require('typescript');
const { PGlite } = require('@electric-sql/pglite');
const { pgcrypto } = require('@electric-sql/pglite/contrib/pgcrypto');
const { NextRequest } = require('next/server');

require.extensions['.ts'] = (mod, filename) => {
  const code = fs.readFileSync(filename, 'utf8');
  mod._compile(ts.transpileModule(code, {compilerOptions: {
    target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, esModuleInterop: true
  }}).outputText, filename);
};

test('clean migrations, browser proof, replay, membership and revocation', async t => {
  const db = new PGlite({extensions:{pgcrypto}});
  t.after(() => db.close());
  const files = ['database/schema.sql', ...fs.readdirSync('database/migrations')
    .filter(f => f.endsWith('.sql')).sort().map(f => 'database/migrations/' + f)];
  for (const file of files) await db.exec(fs.readFileSync(file,'utf8'));
  const query = async (sql, params) => {
    const result = await db.query(sql,params);
    return {...result,rowCount:result.rows.length || result.affectedRows};
  };
  require('../lib/db.ts').getPool = () => ({query, connect:async()=>({query,release(){}})});
  for (const key of ['JWT_SECRET','OTP_SECRET']) process.env[key]=crypto.randomBytes(32).toString('hex');
  process.env.ENABLE_PASSWORD_RESET='true';
  const auth = require('../lib/auth.ts');
  const email = 'test@example.invalid';
  const password = crypto.randomBytes(16).toString('hex');
  const request = (body,cookie='') => new NextRequest('https://example.invalid/api/auth/',{
    method:'POST',headers:{cookie},body:JSON.stringify(body)
  });
  for (const purpose of ['SIGNUP','PASSWORD_RESET']) {
    const code = String(crypto.randomInt(100000,1000000));
    const digest = crypto.createHmac('sha256',process.env.OTP_SECRET).update([email,purpose,code].join(':')).digest('hex');
    await query("INSERT INTO email_otp_challenges(email,purpose,code_hash,expires_at) VALUES($1,$2,$3,now()+interval '10 minutes')",[email,purpose,digest]);
    const verify = require('../app/api/auth/email-otp/verify/route.ts').POST;
    const response = await verify(request({email,purpose,code}));
    assert.equal(response.status,200);
    assert.equal((await verify(request({email,purpose,code}))).status,400);
    const cookie = response.headers.get('set-cookie').split(';')[0];
    const submit = require('../app/api/auth/'+(purpose==='SIGNUP'?'signup':'password-reset')+'/route.ts').POST;
    const body = {email,password,fullName:'Test Owner',businessName:'Test Shop'};
    assert.equal((await submit(request(body))).status,403);
    assert.equal((await submit(request(body,cookie.slice(0,-1)+(cookie.endsWith('0')?'1':'0')))).status,403);
    const done = await submit(request(body,cookie));
    assert.ok(done.ok,await done.text());
    assert.equal((await submit(request(body,cookie))).status,403);
    if (purpose==='SIGNUP') {
      const session = request({},done.headers.get('set-cookie').split(';')[0]);
      const owner = await auth.readSession(session);
      assert.equal(owner.role,'OWNER');
      const foreign = await auth.createSession({...owner,businessId:crypto.randomUUID()});
      assert.equal(await auth.readSession(request({},'ne_session='+foreign)),null);
      await query("UPDATE businesses SET account_status='SUSPENDED'");
      assert.equal(await auth.readSession(session),null);
      await query("UPDATE businesses SET account_status='ACTIVE'");
      const customer = await query("INSERT INTO customers(business_id,name,mobile,email) VALUES($1,'Customer','9000000000',$2) RETURNING id",[owner.businessId,email]);
      const id = customer.rows[0].id;
      await query("INSERT INTO customer_accounts(business_id,customer_id,password_hash) SELECT $1,$2,password_hash FROM users",[owner.businessId,id]);
      const login = require('../app/api/customer-portal/login/route.ts').POST;
      const portal = require('../app/api/customer-portal/me/route.ts').GET;
      const signed = await login(request({identifier:email,password}));
      assert.equal(signed.status,200);
      const customerSession = request({},signed.headers.get('set-cookie').split(';')[0]);
      const book = require('../app/api/business/bookings/route.ts').POST;
      for (const [day,customerId] of [[1,null],[2,id]]) {
        const saved = await book(request({customerId,customerName:'Customer',mobile:'9000000000',
          eventType:'Wedding',eventDate:'2030-01-0'+day,fullAddress:'Test',pincode:'123456'},
          done.headers.get('set-cookie').split(';')[0]));
        assert.equal(saved.status,201,await saved.text());
      }
      const ticket = require('../app/api/customer-portal/tickets/route.ts').POST;
      const cookieHeader = signed.headers.get('set-cookie').split(';')[0];
      const other = (await query("INSERT INTO businesses(name,slug) VALUES('Other','other') RETURNING id")).rows[0].id;
      const addCustomer = async bid => (await query("INSERT INTO customers(business_id,name,mobile) VALUES($1,'Other','9111111111') RETURNING id",[bid])).rows[0].id;
      const local = await addCustomer(owner.businessId);
      const remote = await addCustomer(other);
      for (const [bid,cid,num] of [[owner.businessId,id,'A'],[owner.businessId,local,'B'],[other,remote,'C']]) {
        await query("INSERT INTO invoices(business_id,customer_id,invoice_number) VALUES($1,$2,$3)",[bid,cid,num]);
        if (cid!==id) await query("INSERT INTO customer_support_tickets(business_id,customer_id,subject,message) VALUES($1,$2,'Private','Other customer message')",[bid,cid]);
      }
      const issue = {businessId:other,customerId:remote,subject:'Delivery',message:'Confirm delivery date'};
      assert.equal((await ticket(request(issue,'ne_customer_session=invalid'))).status,401);
      assert.equal((await ticket(request(issue,cookieHeader))).status,201);
      const profile = await portal(customerSession);
      assert.match(profile.headers.get('cache-control'),/no-store/);
      const data = await profile.json();
      assert.deepEqual(data.invoices.map(i=>i.invoice_number),['A']);
      assert.deepEqual(data.tickets.map(i=>i.subject),['Delivery']);
      assert.equal(data.bookings.length,1);
      await query("UPDATE businesses SET account_status='SUSPENDED'");
      assert.equal((await portal(customerSession)).status,401);
      await query("UPDATE businesses SET account_status='ACTIVE'");
      await query("UPDATE customer_accounts SET session_version=session_version+1 WHERE customer_id=$1",[id]);
      assert.equal((await portal(customerSession)).status,401);
      assert.equal((await ticket(request(issue,cookieHeader))).status,401);
      const report = require('../app/api/business/reports/route.ts').GET;
      const product = require('../app/api/business/products/route.ts').GET;
      const refunds = require('../app/api/business/refunds/route.ts').GET;
      const invoices = require('../app/api/business/invoices/route.ts').GET;
      const purchases = require('../app/api/business/purchases/route.ts').GET;
      const invoke = (handler,cookie) => handler(new NextRequest('https://example.invalid/api/business',{headers:{cookie}}));
      const ownerCookie = done.headers.get('set-cookie').split(';')[0];
      await query("INSERT INTO products(business_id,name,selling_price,purchase_price) VALUES($1,'Local product',100,70),($2,'Remote product',200,110)",[owner.businessId,other]);
      assert.equal((await invoke(report,ownerCookie)).status,200);
      const setRole = role=>query("UPDATE memberships SET role=$1 WHERE user_id=$2 AND business_id=$3",[role,owner.userId,owner.businessId]);
      await setRole('CASHIER');
      for (const route of [report,refunds,purchases]) assert.equal((await invoke(route,ownerCookie)).status,403);
      const cashierProducts = await (await invoke(product,ownerCookie)).json();
      assert.equal(cashierProducts.products.length,1);
      assert.equal(cashierProducts.products[0].name,'Local product');
      assert.equal(cashierProducts.products[0].purchase_price,null);
      assert.equal((await invoke(invoices,ownerCookie)).status,200);
      await setRole('EMPLOYEE');
      assert.equal((await invoke(report,ownerCookie)).status,403);
      assert.equal((await invoke(invoices,ownerCookie)).status,403);
      assert.equal((await invoke(purchases,ownerCookie)).status,200);
      await setRole('ADMIN');
      assert.equal((await invoke(refunds,ownerCookie)).status,200);
      await setRole('OWNER');
      const staff = require('../app/api/business/staff/route.ts');
      const staffId = (await query("INSERT INTO users(full_name,email,password_hash) SELECT 'Staff','staff@example.invalid',password_hash FROM users WHERE id=$1 RETURNING id",[owner.userId])).rows[0].id;
      const memberships = (await query("INSERT INTO memberships(business_id,user_id,role) VALUES($1,$2,'EMPLOYEE'),($3,$2,'CASHIER') RETURNING id,business_id",[owner.businessId,staffId,other])).rows;
      const mine = memberships.find(m=>m.business_id===owner.businessId);
      const theirs = memberships.find(m=>m.business_id===other);
      const self = (await query("SELECT id FROM memberships WHERE user_id=$1 AND business_id=$2",[owner.userId,owner.businessId])).rows[0];
      const employeeToken = await auth.createSession({userId:staffId,businessId:owner.businessId,role:'EMPLOYEE',fullName:'Staff',sessionVersion:0});
      const employeeCookie = 'ne_session='+employeeToken;
      const changeRole = (membershipId,role,cookie=ownerCookie)=>staff.PATCH(new NextRequest('https://example.invalid/api/business/staff',{method:'PATCH',headers:{cookie},body:JSON.stringify({membershipId,role})}));
      const team = await invoke(staff.GET,ownerCookie);
      assert.equal(team.status,200);
      assert.match(team.headers.get('cache-control'),/no-store/);
      assert.equal((await team.json()).members.length,2);
      assert.equal((await invoke(staff.GET,employeeCookie)).status,403);
      assert.equal((await changeRole(mine.id,'ADMIN',employeeCookie)).status,403);
      assert.equal((await changeRole(theirs.id,'ADMIN')).status,404);
      assert.equal((await changeRole(self.id,'ADMIN')).status,403);
      assert.equal((await changeRole(mine.id,'OWNER')).status,400);
      assert.equal((await changeRole(mine.id,'ADMIN')).status,200);
      assert.equal((await auth.readSession(request({},employeeCookie))).role,'ADMIN');
      assert.equal((await invoke(staff.GET,employeeCookie)).status,200);
      assert.equal((await changeRole(mine.id,'CASHIER',employeeCookie)).status,403);
      assert.equal((await query("SELECT role FROM memberships WHERE id=$1",[theirs.id])).rows[0].role,'CASHIER');
      assert.equal((await query("SELECT count(*)::int AS n FROM audit_logs WHERE action='STAFF_ROLE_CHANGED'")).rows[0].n,1);
      t.session = session;
    } else {
      assert.equal(await auth.readSession(t.session),null);
      const login = require('../app/api/auth/login/route.ts').POST;
      const signed = await login(request({identity:email,password}));
      assert.equal(signed.status,200);
      const cookie = signed.headers.get('set-cookie').split(';')[0];
      const revoke = require('../app/api/auth/logout-all/route.ts').POST;
      assert.equal((await revoke(request({},cookie))).status,200);
      assert.equal(await auth.readSession(request({},cookie)),null);
      assert.equal((await revoke(request({},cookie))).status,401);
      assert.equal((await query("SELECT count(*)::int AS n FROM audit_logs WHERE action='SESSIONS_REVOKED'")).rows[0].n,1);
    }
  }
});

const { preflight } = require('./migrate.cjs');

test('migration preflight checks history before writes', async t => {
  const db = new PGlite({extensions:{pgcrypto}});
  t.after(() => db.close());
  const plan = await preflight(db);
  assert.ok(plan.length > 0);
  await db.exec(plan[0].sql);
  await assert.rejects(preflight(db), /without migration history/);
  await db.exec('CREATE TABLE schema_migrations(id text primary key, checksum text not null)');
  await assert.rejects(preflight(db), /without migration history/);
  const record = m => db.query('INSERT INTO schema_migrations VALUES ($1,$2)',[m.id,m.hash]);
  await record(plan[1]);
  await assert.rejects(preflight(db), /Incomplete/);
  await db.exec('DELETE FROM schema_migrations');
  await record(plan[0]);
  assert.equal((await preflight(db)).length, plan.length - 1);
  for (const m of plan.slice(1)) {
    await db.exec(m.sql);
    await record(m);
  }
  assert.deepEqual(await preflight(db), []);
  await db.exec("INSERT INTO schema_migrations VALUES ('future','unknown')");
  await assert.rejects(preflight(db), /Unknown/);
  await db.exec("DELETE FROM schema_migrations WHERE id='future'; UPDATE schema_migrations SET checksum='invalid'");
  await assert.rejects(preflight(db), /Checksum mismatch/);
});
