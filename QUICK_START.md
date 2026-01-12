# Restaurant Management API - Quick Start Guide

## Overview

This guide helps you get started with the Restaurant Management API endpoints. The API provides full CRUD operations for managing restaurants and their tables.

## Prerequisites

1. Node.js 14+ installed
2. PostgreSQL database running
3. Dependencies installed: `npm install`
4. Environment configured (`.env` file with database credentials)
5. Database schema set up (migrations run)

## Starting the Server

```bash
# Development mode (with auto-reload)
npm run dev

# Production mode
npm run build
npm start
```

The server will start on `http://localhost:3000`

API endpoints are at: `http://localhost:3000/api/v1`

## Authentication

Currently, the API has no authentication. All endpoints are public. Add authentication middleware as needed.

## Core Concepts

### Time Format
- All times use **24-hour HH:MM format**
- Examples: `11:00`, `23:00`, `06:30`

### Restaurant ID
- All restaurant endpoints use UUID format
- Example: `550e8400-e29b-41d4-a716-446655440000`

### Response Codes
- `200` - Success (GET)
- `201` - Created (POST successful)
- `400` - Validation error
- `404` - Not found
- `500` - Server error

## Common Workflows

### Workflow 1: Create a Restaurant

**Step 1:** Create the restaurant

```bash
curl -X POST http://localhost:3000/api/v1/restaurants \
  -H "Content-Type: application/json" \
  -d '{
    "name": "My Restaurant",
    "address": "123 Main St",
    "city": "New York",
    "phone": "+1-555-0100",
    "email": "info@myrestaurant.com",
    "opening_time": "11:00",
    "closing_time": "23:00",
    "total_tables": 10,
    "capacity": 60
  }'
```

**Response:** 
```json
{
  "success": true,
  "message": "Restaurant created successfully",
  "data": {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "name": "My Restaurant",
    ...
  }
}
```

**Step 2:** Save the restaurant ID from the response

---

### Workflow 2: Add Tables to Restaurant

**Step 1:** Add first table

```bash
curl -X POST http://localhost:3000/api/v1/restaurants/550e8400-e29b-41d4-a716-446655440000/tables \
  -H "Content-Type: application/json" \
  -d '{
    "table_number": 1,
    "capacity": 4,
    "location": "Window"
  }'
```

**Step 2:** Add more tables (repeat with different table_number)

```bash
curl -X POST http://localhost:3000/api/v1/restaurants/550e8400-e29b-41d4-a716-446655440000/tables \
  -H "Content-Type: application/json" \
  -d '{
    "table_number": 2,
    "capacity": 2,
    "location": "Bar"
  }'
```

---

### Workflow 3: Get Restaurant with Tables

```bash
curl -X GET http://localhost:3000/api/v1/restaurants/550e8400-e29b-41d4-a716-446655440000
```

**Response:** 
```json
{
  "success": true,
  "data": {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "name": "My Restaurant",
    "tables": [
      {
        "id": "660e8400-e29b-41d4-a716-446655440000",
        "table_number": 1,
        "capacity": 4,
        "location": "Window",
        "is_available": true
      },
      {
        "id": "770e8400-e29b-41d4-a716-446655440000",
        "table_number": 2,
        "capacity": 2,
        "location": "Bar",
        "is_available": true
      }
    ]
  }
}
```

---

### Workflow 4: Find Available Tables for Reservation

**Get all available tables:**

```bash
curl -X GET http://localhost:3000/api/v1/restaurants/550e8400-e29b-41d4-a716-446655440000/tables/available
```

**Get available tables for party of 4:**

```bash
curl -X GET "http://localhost:3000/api/v1/restaurants/550e8400-e29b-41d4-a716-446655440000/tables/available?capacity=4"
```

---

### Workflow 5: Check Restaurant Statistics

```bash
curl -X GET http://localhost:3000/api/v1/restaurants/550e8400-e29b-41d4-a716-446655440000/stats
```

**Response:**
```json
{
  "success": true,
  "data": {
    "restaurant": {
      "id": "550e8400-e29b-41d4-a716-446655440000",
      "name": "My Restaurant"
    },
    "stats": {
      "totalReservations": 5,
      "pendingReservations": 2,
      "confirmedReservations": 3,
      "totalTables": 10,
      "availableTables": 7
    }
  }
}
```

---

## Validation Rules

### Restaurant Creation

| Field | Rule | Example |
|-------|------|---------|
| name | Required, 2-255 chars | "The Golden Fork" |
| opening_time | Required, HH:MM format | "11:00" |
| closing_time | Required, HH:MM format | "23:00" |
| closing_time | Must be after opening_time | - |
| total_tables | Required, > 0 | 12 |
| capacity | Required, > 0, >= total_tables | 80 |
| email | Optional, valid format | "info@restaurant.com" |
| phone | Optional, phone format | "+1-555-0100" |

### Table Creation

| Field | Rule | Example |
|-------|------|---------|
| table_number | Required, positive integer | 1 |
| table_number | Must be unique per restaurant | - |
| capacity | Required, 1-20 | 4 |
| location | Optional, max 100 chars | "Window" |

---

## Error Handling

### Validation Error
```json
{
  "error": "Validation failed",
  "details": [
    {
      "type": "field",
      "value": "",
      "msg": "Restaurant name is required",
      "path": "name",
      "location": "body"
    }
  ]
}
```

### Not Found Error
```json
{
  "error": "Restaurant not found"
}
```

### Duplicate Table Error
```json
{
  "error": "Validation failed",
  "details": ["Table number already exists for this restaurant"]
}
```

---

## Testing with Postman

1. **Import Collection:**
   - Create a new Postman collection
   - Add the endpoints from API_DOCUMENTATION.md

2. **Set Variables:**
   - Create a variable `baseUrl`: `http://localhost:3000/api/v1`
   - Create a variable `restaurantId`: (set after creating a restaurant)

3. **Run Requests:**
   - Use `{{baseUrl}}` in URLs
   - Use `{{restaurantId}}` for path parameters

---

## Testing with cURL

All examples use cURL. Run directly in terminal:

```bash
# List all requests
curl -X GET http://localhost:3000/api/v1/restaurants

# Create restaurant
curl -X POST http://localhost:3000/api/v1/restaurants \
  -H "Content-Type: application/json" \
  -d '{...}'
```

---

## Using in Code

### JavaScript/TypeScript Example

```typescript
import fetch from 'node-fetch';

const API_BASE = 'http://localhost:3000/api/v1';

// Create restaurant
async function createRestaurant() {
  const response = await fetch(`${API_BASE}/restaurants`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'My Restaurant',
      opening_time: '11:00',
      closing_time: '23:00',
      total_tables: 10,
      capacity: 60,
    }),
  });
  
  const data = await response.json();
  return data.data.id;
}

// Add table
async function addTable(restaurantId) {
  const response = await fetch(
    `${API_BASE}/restaurants/${restaurantId}/tables`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        table_number: 1,
        capacity: 4,
        location: 'Window',
      }),
    }
  );
  
  return await response.json();
}

// Get restaurant with tables
async function getRestaurant(restaurantId) {
  const response = await fetch(
    `${API_BASE}/restaurants/${restaurantId}`
  );
  return await response.json();
}

// Main
(async () => {
  const restaurantId = await createRestaurant();
  await addTable(restaurantId);
  const restaurant = await getRestaurant(restaurantId);
  console.log(restaurant);
})();
```

---

## Troubleshooting

### Connection Refused
- Ensure server is running: `npm run dev`
- Check port 3000 is available

### Database Connection Error
- Verify PostgreSQL is running
- Check `.env` file credentials
- Ensure database exists: `createdb restaurant_db`

### Validation Errors
- Check time format: must be HH:MM (24-hour)
- Check capacity: must be 1-20 for tables
- Check restaurant ID: must be valid UUID

### 404 Not Found
- Verify restaurant ID is correct
- Use `GET /restaurants` to list all IDs
- Check UUID format

---

## Next Steps

1. **Add Reservations:** Implement POST /reservations endpoint
2. **Authentication:** Add JWT authentication
3. **Advanced Filtering:** Add filters to GET /restaurants
4. **Pagination:** Add limit/offset parameters
5. **Error Logging:** Implement structured logging

---

## API Reference

See [API_DOCUMENTATION.md](../API_DOCUMENTATION.md) for complete endpoint reference.
