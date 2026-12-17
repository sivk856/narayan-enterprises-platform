#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { Client } = require('pg');

const root = path.resolve(__dirname, '..');
const migrations = [
  { id: '001_base_schema', file: 'database/schema.sql' },
  { id: '002_invoice_payment_ledger', file: 'database/migrations/002_invoice_payment_ledger.sql' },
  { id: '003_invoice_refunds', file: 'database/migrations/003_invoice_refunds.sql' },
  { id: '003a_refund_tenant_key', file: 'database/migrations/003a_refund_tenant_key.sql' },
  { id: '004_refund_stock_returns', file: 'database/migrations/004_refund_stock_returns.sql' },
  { id: '005_stock_adjustments', file: 'database/migrations/005_stock_adjustments.sql' },
  { id: '006_email_otp_auth', file: 'database/migrations/006_email_otp_auth.sql' },
  { id: '007_session_version', file: 'database/migrations/007_session_version.sql' },
  { id: '008_login_rate_limits', file: 'database/migrations/008_login_rate_limits.sql' },
  { id: '009_customer_portal', file: 'database/migrations/009_customer_portal.sql' },
  { id: '010_platform_tenant_controls', file: 'database/migrations/010_platform_tenant_controls.sql' },
  { id: '011_booking_customer', file: 'database/migrations/011_booking_customer.sql' },
];

function checksum(content) {
  return crypto.createHash('sha256').update(content).digest('hex');
}

async function preflight(client) {
  const plan = migrations.map(m => {
    const sql = fs.readFileSync(path.join(root, m.file), 'utf8');
    return {...m, sql, hash: checksum(sql)};
  });
  const {rows:[state]} = await client.query(`
    SELECT to_regclass('public.schema_migrations') IS NOT NULL AS tracked,
      EXISTS (SELECT FROM pg_tables WHERE schemaname='public'
        AND tablename <> 'schema_migrations') AS populated,
      current_schema() AS target
  `);
  if (state.target !== 'public') throw new Error('Expected public as the migration schema.');
  const history = state.tracked
    ? (await client.query('SELECT id, checksum FROM public.schema_migrations')).rows : [];
  if (!history.length && state.populated) {
    throw new Error('Existing database without migration history. Verify a restored copy and establish a reviewed baseline before applying changes.');
  }
  const applied = new Map(history.map(r => [r.id, r.checksum]));
  for (const [i, m] of plan.entries()) {
    if (applied.has(m.id) && applied.get(m.id) !== m.hash)
      throw new Error('Checksum mismatch for ' + m.id);
    if (applied.has(m.id) && i && !applied.has(plan[i-1].id))
      throw new Error('Incomplete migration history before ' + m.id);
  }
  if (history.some(r => !plan.some(m => m.id === r.id)))
    throw new Error('Unknown migration in database. Check release version.');
  return plan.filter(m => !applied.has(m.id));
}

async function main() {
  if (process.argv.slice(2).some(arg => arg !== '--check')) throw new Error('Only --check is supported.');
  if (!process.env.DATABASE_URL) {
    throw new Error('DATABASE_URL is not set. Configure it in the deployment environment before running migrations.');
  }

  const client = new Client({
    connectionString: process.env.DATABASE_URL,
    ssl: { rejectUnauthorized: true },
    connectionTimeoutMillis: 10000,
  });

  await client.connect();
  let locked = false;
  try {
    await client.query('SELECT pg_advisory_lock($1)', [741902611]);
    locked = true;
    const pending = await preflight(client);
    if (process.argv.includes('--check')) {
      console.log('Pending migrations:', pending.map(m => m.id).join(', ') || 'none');
      return;
    }
    await client.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        id TEXT PRIMARY KEY,
        checksum TEXT NOT NULL,
        applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `);

    for (const {id, sql, hash} of pending) {
      await client.query('BEGIN');
      try {
        await client.query(sql);
        await client.query(
          'INSERT INTO schema_migrations(id, checksum) VALUES ($1, $2)',
          [id, hash]
        );
        await client.query('COMMIT');
        console.log(`APPLIED ${id}`);
      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      }
    }

    console.log('Database migrations completed successfully.');
  } finally {
    if (locked) await client.query('SELECT pg_advisory_unlock($1)', [741902611]).catch(() => {});
    await client.end();
  }
}

module.exports = { preflight };
if (require.main === module) main().catch((error) => {
  console.error('Database migration failed:', error.message);
  process.exitCode = 1;
});
