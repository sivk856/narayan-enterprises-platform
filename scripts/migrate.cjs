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

async function main() {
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
    await client.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        id TEXT PRIMARY KEY,
        checksum TEXT NOT NULL,
        applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `);

    for (const migration of migrations) {
      const fullPath = path.join(root, migration.file);
      if (!fs.existsSync(fullPath)) throw new Error(`Migration file missing: ${migration.file}`);
      const sql = fs.readFileSync(fullPath, 'utf8');
      const hash = checksum(sql);
      const existing = await client.query(
        'SELECT checksum FROM schema_migrations WHERE id = $1',
        [migration.id]
      );

      if (existing.rowCount) {
        if (existing.rows[0].checksum !== hash) {
          throw new Error(`Checksum mismatch for ${migration.id}. Applied migrations must not be edited; create a new migration instead.`);
        }
        console.log(`SKIP ${migration.id} (already applied)`);
        continue;
      }

      await client.query('BEGIN');
      try {
        await client.query(sql);
        await client.query(
          'INSERT INTO schema_migrations(id, checksum) VALUES ($1, $2)',
          [migration.id, hash]
        );
        await client.query('COMMIT');
        console.log(`APPLIED ${migration.id}`);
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

main().catch((error) => {
  console.error('Database migration failed:', error.message);
  process.exitCode = 1;
});
