CREATE TABLE IF NOT EXISTS invoice_refund_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  refund_id UUID NOT NULL,
  invoice_item_id UUID NOT NULL,
  quantity NUMERIC(14,3) NOT NULL CHECK (quantity > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  FOREIGN KEY (business_id, refund_id) REFERENCES invoice_refunds(business_id, id) ON DELETE CASCADE,
  FOREIGN KEY (business_id, invoice_item_id) REFERENCES invoice_items(business_id, id)
);
CREATE INDEX IF NOT EXISTS invoice_refund_items_invoice_item_idx ON invoice_refund_items(business_id, invoice_item_id);
