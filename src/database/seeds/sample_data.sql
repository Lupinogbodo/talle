-- Seed data for development and testing
-- Migration: 004_seed_sample_data.sql
-- This file populates sample restaurants, tables, and reservations

-- Insert sample restaurants
INSERT INTO restaurants (name, address, city, phone, email, opening_time, closing_time, total_tables, capacity)
VALUES
  ('The Golden Fork', '123 Main Street', 'New York', '+1-555-0101', 'contact@goldenfork.com', '11:00:00', '23:00:00', 12, 80),
  ('Ocean View Bistro', '456 Coastal Road', 'San Francisco', '+1-555-0102', 'info@oceanview.com', '10:30:00', '22:30:00', 15, 95),
  ('The Italian Kitchen', '789 Mulberry Lane', 'Boston', '+1-555-0103', 'hello@italiankitchen.com', '12:00:00', '23:30:00', 10, 65),
  ('Sakura Sushi', '321 Asia Street', 'Los Angeles', '+1-555-0104', 'contact@sakura.com', '11:30:00', '23:00:00', 8, 50),
  ('The Steakhouse', '654 Beef Avenue', 'Chicago', '+1-555-0105', 'reservations@steakhouse.com', '17:00:00', '23:00:00', 20, 120)
ON CONFLICT DO NOTHING;

-- Insert sample tables for The Golden Fork
INSERT INTO tables (restaurant_id, table_number, capacity, location)
SELECT 
  r.id, 
  tables.table_num,
  tables.cap,
  tables.loc
FROM restaurants r
CROSS JOIN (VALUES
  (1, 2, 'Window Seat'),
  (2, 2, 'Window Seat'),
  (3, 2, 'Corner'),
  (4, 4, 'Center'),
  (5, 4, 'Center'),
  (6, 4, 'Patio'),
  (7, 6, 'Private'),
  (8, 6, 'Private'),
  (9, 8, 'Hall'),
  (10, 8, 'Hall'),
  (11, 2, 'Bar'),
  (12, 3, 'Bar')
) AS tables(table_num, cap, loc)
WHERE r.name = 'The Golden Fork'
ON CONFLICT DO NOTHING;

-- Insert sample tables for Ocean View Bistro
INSERT INTO tables (restaurant_id, table_number, capacity, location)
SELECT 
  r.id, 
  tables.table_num,
  tables.cap,
  tables.loc
FROM restaurants r
CROSS JOIN (VALUES
  (1, 2, 'Oceanview'),
  (2, 2, 'Oceanview'),
  (3, 4, 'Oceanview'),
  (4, 4, 'Interior'),
  (5, 4, 'Interior'),
  (6, 6, 'Interior'),
  (7, 6, 'Private Room'),
  (8, 8, 'Private Room'),
  (9, 2, 'Bar'),
  (10, 4, 'Lounge'),
  (11, 4, 'Lounge'),
  (12, 6, 'Terrace'),
  (13, 6, 'Terrace'),
  (14, 2, 'Counter'),
  (15, 3, 'Counter')
) AS tables(table_num, cap, loc)
WHERE r.name = 'Ocean View Bistro'
ON CONFLICT DO NOTHING;

-- Insert sample reservations
INSERT INTO reservations (restaurant_id, table_id, customer_name, customer_email, phone, party_size, reservation_date, start_time, end_time, status)
SELECT 
  r.id,
  t.id,
  res.customer_name,
  res.email,
  res.phone,
  res.party_size,
  res.res_date,
  res.start_time,
  res.end_time,
  res.status
FROM restaurants r
CROSS JOIN (
  SELECT t.id FROM tables t WHERE t.restaurant_id = r.id LIMIT 1
) t
CROSS JOIN (VALUES
  ('John Smith', 'john@example.com', '+1-555-1001', 2, CURRENT_DATE + INTERVAL '1 day', '19:00:00', '20:30:00', 'confirmed'::reservation_status),
  ('Jane Doe', 'jane@example.com', '+1-555-1002', 4, CURRENT_DATE + INTERVAL '1 day', '20:00:00', '21:30:00', 'confirmed'::reservation_status),
  ('Robert Johnson', 'robert@example.com', '+1-555-1003', 2, CURRENT_DATE + INTERVAL '2 days', '19:30:00', '21:00:00', 'pending'::reservation_status),
  ('Emily Wilson', 'emily@example.com', '+1-555-1004', 6, CURRENT_DATE + INTERVAL '3 days', '18:30:00', '20:30:00', 'pending'::reservation_status),
  ('Michael Brown', 'michael@example.com', '+1-555-1005', 4, CURRENT_DATE + INTERVAL '7 days', '20:00:00', '22:00:00', 'pending'::reservation_status)
) AS res(customer_name, email, phone, party_size, res_date, start_time, end_time, status)
WHERE r.name = 'The Golden Fork'
ON CONFLICT DO NOTHING;

-- Insert sample reservations for Ocean View Bistro
INSERT INTO reservations (restaurant_id, customer_name, customer_email, phone, party_size, reservation_date, start_time, end_time, status)
SELECT 
  r.id,
  res.customer_name,
  res.email,
  res.phone,
  res.party_size,
  res.res_date,
  res.start_time,
  res.end_time,
  res.status
FROM restaurants r
CROSS JOIN (VALUES
  ('Sarah Martinez', 'sarah@example.com', '+1-555-2001', 2, CURRENT_DATE + INTERVAL '1 day', '18:00:00', '19:30:00', 'confirmed'::reservation_status),
  ('David Lee', 'david@example.com', '+1-555-2002', 8, CURRENT_DATE + INTERVAL '2 days', '19:00:00', '21:00:00', 'confirmed'::reservation_status),
  ('Lisa Anderson', 'lisa@example.com', '+1-555-2003', 4, CURRENT_DATE + INTERVAL '4 days', '20:00:00', '21:30:00', 'pending'::reservation_status),
  ('Christopher Taylor', 'chris@example.com', '+1-555-2004', 2, CURRENT_DATE + INTERVAL '5 days', '19:30:00', '21:00:00', 'pending'::reservation_status)
) AS res(customer_name, email, phone, party_size, res_date, start_time, end_time, status)
WHERE r.name = 'Ocean View Bistro'
ON CONFLICT DO NOTHING;
