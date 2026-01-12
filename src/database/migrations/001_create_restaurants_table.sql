-- Create restaurants table
-- Migration: 001_create_restaurants_table.sql
-- Description: Creates the restaurants table with core restaurant information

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
  
  -- Constraints
  CONSTRAINT chk_total_tables_positive CHECK (total_tables > 0),
  CONSTRAINT chk_capacity_positive CHECK (capacity > 0),
  CONSTRAINT chk_valid_hours CHECK (opening_time < closing_time),
  CONSTRAINT chk_email_format CHECK (email ~ '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}$' OR email IS NULL)
);

-- Create indexes for frequently queried fields
CREATE INDEX idx_restaurants_name ON restaurants(name);
CREATE INDEX idx_restaurants_city ON restaurants(city);
CREATE INDEX idx_restaurants_email ON restaurants(email);
CREATE INDEX idx_restaurants_created_at ON restaurants(created_at);

-- Create trigger to update updated_at timestamp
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
