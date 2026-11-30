-- Additive migration: invoice payment ledger
CREATE TABLE IF NOT EXISTS invoice_payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  invoice_id UUID NOT NULL,
  amount NUMERIC(14,2) NOT NULL CHECK (amount > 0),
  method TEXT NOT NULL DEFAULT 'CASH' CHECK (method IN ('CASH','UPI','CARD','BANK_TRANSFER','OTHER')),
  reference TEXT,
  note TEXT,
  received_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  FOREIGN KEY (business_id, invoice_id) REFERENCES invoices(business_id,id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS invoice_payments_business_time_idx ON invoice_payments(business_id,created_at DESC);
