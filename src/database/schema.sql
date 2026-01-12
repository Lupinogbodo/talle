-- Complete Restaurant Reservation System Schema
-- This file contains the full schema definition for the restaurant reservation system

-- ============================================================================
-- RESTAURANTS TABLE
-- ============================================================================
CREATE TABLE IF NOT EXISTS restaurants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(255) NOT NULL,
  address VARCHAR(500),
  city VARCHAR(100),
  phone VARCHAR(20),
  email VARCHAR(255),
  opening_time TIME NOT NULL,
  closing_time TIME NOT NULL,
  total_tables INTEGER NOT NULL,
  capacity INTEGER NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  
  CONSTRAINT chk_total_tables_positive CHECK (total_tables > 0),
  CONSTRAINT chk_capacity_positive CHECK (capacity > 0),
  CONSTRAINT chk_valid_hours CHECK (opening_time < closing_time),
  CONSTRAINT chk_email_format CHECK (email ~ '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}$' OR email IS NULL)
);

CREATE INDEX idx_restaurants_name ON restaurants(name);
CREATE INDEX idx_restaurants_city ON restaurants(city);
CREATE INDEX idx_restaurants_email ON restaurants(email);
CREATE INDEX idx_restaurants_created_at ON restaurants(created_at);

-- ============================================================================
-- TABLES TABLE
-- ============================================================================
CREATE TABLE IF NOT EXISTS tables (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL,
  table_number INTEGER NOT NULL,
  capacity INTEGER NOT NULL,
  location VARCHAR(100),
  is_available BOOLEAN DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  
  CONSTRAINT fk_tables_restaurant_id FOREIGN KEY (restaurant_id)
    REFERENCES restaurants(id) ON DELETE CASCADE,
  CONSTRAINT chk_table_capacity_positive CHECK (capacity > 0),
  CONSTRAINT chk_unique_table_number UNIQUE (restaurant_id, table_number)
);

CREATE INDEX idx_tables_restaurant_id ON tables(restaurant_id);
CREATE INDEX idx_tables_capacity ON tables(capacity);
CREATE INDEX idx_tables_is_available ON tables(is_available);
CREATE INDEX idx_tables_created_at ON tables(created_at);
CREATE INDEX idx_tables_restaurant_available ON tables(restaurant_id, is_available);

-- ============================================================================
-- RESERVATION STATUS ENUM
-- ============================================================================
CREATE TYPE reservation_status AS ENUM (
  'pending',
  'confirmed',
  'checked_in',
  'completed',
  'cancelled',
  'no_show'
);

-- ============================================================================
-- RESERVATIONS TABLE
-- ============================================================================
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
  
  CONSTRAINT fk_reservations_restaurant_id FOREIGN KEY (restaurant_id)
    REFERENCES restaurants(id) ON DELETE CASCADE,
  CONSTRAINT fk_reservations_table_id FOREIGN KEY (table_id)
    REFERENCES tables(id) ON DELETE SET NULL,
  CONSTRAINT chk_party_size_positive CHECK (party_size > 0),
  CONSTRAINT chk_valid_time_range CHECK (start_time < end_time),
  CONSTRAINT chk_duration_positive CHECK (duration_minutes IS NULL OR duration_minutes > 0),
  CONSTRAINT chk_reservation_date_future CHECK (reservation_date >= CURRENT_DATE),
  CONSTRAINT chk_email_format CHECK (customer_email ~ '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}$' OR customer_email IS NULL)
);

CREATE INDEX idx_reservations_restaurant_id ON reservations(restaurant_id);
CREATE INDEX idx_reservations_table_id ON reservations(table_id);
CREATE INDEX idx_reservations_phone ON reservations(phone);
CREATE INDEX idx_reservations_status ON reservations(status);
CREATE INDEX idx_reservations_reservation_date ON reservations(reservation_date);
CREATE INDEX idx_reservations_created_at ON reservations(created_at);
CREATE INDEX idx_reservations_start_time ON reservations(start_time);
CREATE INDEX idx_reservations_restaurant_date ON reservations(restaurant_id, reservation_date);
CREATE INDEX idx_reservations_restaurant_status ON reservations(restaurant_id, status);
CREATE INDEX idx_reservations_table_date_time ON reservations(table_id, reservation_date, start_time);
CREATE INDEX idx_reservations_restaurant_date_status ON reservations(restaurant_id, reservation_date, status);

-- ============================================================================
-- TRIGGERS
-- ============================================================================

-- Update timestamp trigger for restaurants
CREATE OR REPLACE FUNCTION update_restaurants_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = CURRENT_TIMESTAMP;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER restaurants_updated_at_trigger
BEFORE UPDATE ON restaurants
FOR EACH ROW
EXECUTE FUNCTION update_restaurants_updated_at();

-- Update timestamp trigger for tables
CREATE OR REPLACE FUNCTION update_tables_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = CURRENT_TIMESTAMP;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER tables_updated_at_trigger
BEFORE UPDATE ON tables
FOR EACH ROW
EXECUTE FUNCTION update_tables_updated_at();

-- Update timestamp trigger for reservations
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

-- Calculate reservation duration trigger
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
