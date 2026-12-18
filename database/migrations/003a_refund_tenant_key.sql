CREATE UNIQUE INDEX IF NOT EXISTS invoice_refunds_business_id_id_key ON invoice_refunds(business_id,id);
CREATE UNIQUE INDEX IF NOT EXISTS invoice_items_business_id_id_key ON invoice_items(business_id,id);
