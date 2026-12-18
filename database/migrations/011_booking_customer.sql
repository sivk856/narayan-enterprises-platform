-- Leave historical rows unlinked until ownership is confirmed.
ALTER TABLE event_bookings ADD COLUMN IF NOT EXISTS customer_id UUID;
ALTER TABLE event_bookings ADD CONSTRAINT booking_customer_tenant_fk
  FOREIGN KEY (business_id, customer_id) REFERENCES customers(business_id,id);
CREATE INDEX IF NOT EXISTS booking_customer_date_idx
  ON event_bookings(business_id,customer_id,event_date DESC);
