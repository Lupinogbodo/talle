-- Create tables table
-- Migration: 002_create_tables_table.sql
-- Description: Creates the tables table for managing restaurant tables

CREATE TABLE IF NOT EXISTS tables (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL,
  table_number INTEGER NOT NULL,
  capacity INTEGER NOT NULL,
  location VARCHAR(100),
  is_available BOOLEAN DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  
  -- Foreign Keys
  CONSTRAINT fk_tables_restaurant_id FOREIGN KEY (restaurant_id)
    REFERENCES restaurants(id) ON DELETE CASCADE,
  
  -- Constraints
  CONSTRAINT chk_table_capacity_positive CHECK (capacity > 0),
  CONSTRAINT chk_unique_table_number UNIQUE (restaurant_id, table_number)
);

-- Create indexes for frequently queried fields
CREATE INDEX idx_tables_restaurant_id ON tables(restaurant_id);
CREATE INDEX idx_tables_capacity ON tables(capacity);
CREATE INDEX idx_tables_is_available ON tables(is_available);
CREATE INDEX idx_tables_created_at ON tables(created_at);
CREATE INDEX idx_tables_restaurant_available ON tables(restaurant_id, is_available);

-- Create trigger to update updated_at timestamp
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
