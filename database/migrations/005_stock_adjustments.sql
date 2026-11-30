-- Inventory stock adjustment ledger
CREATE TABLE IF NOT EXISTS stock_adjustments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  product_id UUID NOT NULL,
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  adjustment_type TEXT NOT NULL CHECK (adjustment_type IN ('INCREASE','DECREASE')),
  quantity NUMERIC(14,3) NOT NULL CHECK (quantity > 0),
  reason TEXT NOT NULL,
  stock_before NUMERIC(14,3) NOT NULL,
  stock_after NUMERIC(14,3) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  FOREIGN KEY (business_id,product_id) REFERENCES products(business_id,id)
);
CREATE INDEX IF NOT EXISTS stock_adjustments_business_time_idx
  ON stock_adjustments(business_id,created_at DESC);
