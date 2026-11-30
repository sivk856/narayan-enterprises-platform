# Database setup — M/S NARAYAN ENTERPRISES

The SQL in [schema.sql](./schema.sql) is the initial PostgreSQL data model for businesses, users, memberships, customers, suppliers, products, purchases, invoices, expenses, event bookings and audit logs.

## Current status

- The SQL schema is committed, but has **not** been applied to Neon.
- The deployed preview still stores its demo records in each browser's localStorage.
- There is no server-side sign-in, tenant authorization, payment processing or production data protection yet.
- Do not enter real customer, GST, financial or payment records in the preview.

## Apply the schema when ready

1. Open the Neon project dashboard and select the SQL Editor for the intended project.
2. Review `schema.sql` in this repository before running it.
3. Run it only in the dedicated Narayan Enterprises database, never in an unrelated database.
4. Keep the connection string private. Do not paste it into GitHub, source files, screenshots or chat.
5. Add it to the Render service's Environment settings as `DATABASE_URL` using the Render dashboard's secret environment-variable field.

**Important:** Setting `DATABASE_URL` and applying the schema alone will not connect the current UI to the database. The API layer, password hashing, session/JWT validation, tenant scoping, role checks, audit events, migrations and security tests must be implemented before real data is used. The current SQL is a schema foundation, not a complete security boundary.
