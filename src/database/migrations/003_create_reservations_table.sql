-- Create reservations table
-- Migration: 003_create_reservations_table.sql
-- Description: Creates the reservations table for managing customer reservations

CREATE TYPE reservation_status AS ENUM (
  'pending',
  'confirmed',
  'checked_in',
  'completed',
  'cancelled',
  'no_show'
);

CREATE TABLE IF NOT EXISTS reservations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL,
  table_id UUID,
  customer_name VARCHAR(255) NOT NULL,
  customer_email VARCHAR(255),
  phone VARCHAR(20) NOT NULL,
  party_size INTEGER NOT NULL,
  reservation_date DATE NOT NULL,
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  duration_minutes INTEGER,
  special_requests TEXT,
  status reservation_status DEFAULT 'pending',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  
  -- Foreign Keys
  CONSTRAINT fk_reservations_restaurant_id FOREIGN KEY (restaurant_id)
    REFERENCES restaurants(id) ON DELETE CASCADE,
  CONSTRAINT fk_reservations_table_id FOREIGN KEY (table_id)
    REFERENCES tables(id) ON DELETE SET NULL,
  
  -- Constraints
  CONSTRAINT chk_party_size_positive CHECK (party_size > 0),
  CONSTRAINT chk_valid_time_range CHECK (start_time < end_time),
  CONSTRAINT chk_duration_positive CHECK (duration_minutes IS NULL OR duration_minutes > 0),
  CONSTRAINT chk_reservation_date_future CHECK (reservation_date >= CURRENT_DATE),
  CONSTRAINT chk_email_format CHECK (customer_email ~ '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}$' OR customer_email IS NULL)
);

-- Create indexes for frequently queried fields
CREATE INDEX idx_reservations_restaurant_id ON reservations(restaurant_id);
CREATE INDEX idx_reservations_table_id ON reservations(table_id);
CREATE INDEX idx_reservations_phone ON reservations(phone);
CREATE INDEX idx_reservations_status ON reservations(status);
CREATE INDEX idx_reservations_reservation_date ON reservations(reservation_date);
CREATE INDEX idx_reservations_created_at ON reservations(created_at);
CREATE INDEX idx_reservations_start_time ON reservations(start_time);

-- Composite indexes for common queries
CREATE INDEX idx_reservations_restaurant_date ON reservations(restaurant_id, reservation_date);
CREATE INDEX idx_reservations_restaurant_status ON reservations(restaurant_id, status);
CREATE INDEX idx_reservations_table_date_time ON reservations(table_id, reservation_date, start_time);
CREATE INDEX idx_reservations_restaurant_date_status ON reservations(restaurant_id, reservation_date, status);

-- Create trigger to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_reservations_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = CURRENT_TIMESTAMP;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER reservations_updated_at_trigger
BEFORE UPDATE ON reservations
FOR EACH ROW
EXECUTE FUNCTION update_reservations_updated_at();

-- Create trigger to calculate duration if not provided
CREATE OR REPLACE FUNCTION calculate_reservation_duration()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.duration_minutes IS NULL THEN
    NEW.duration_minutes := EXTRACT(EPOCH FROM (NEW.end_time - NEW.start_time))::INTEGER / 60;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER reservations_calculate_duration_trigger
BEFORE INSERT OR UPDATE ON reservations
FOR EACH ROW
EXECUTE FUNCTION calculate_reservation_duration();
