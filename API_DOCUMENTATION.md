# Restaurant Management API Documentation

## Base URL
```
http://localhost:3000/api/v1
```

## Overview

The Restaurant Management API provides endpoints for managing restaurants, their tables, and related information. All endpoints return JSON responses with consistent formatting.

---

## Response Format

### Success Response (2xx)
```json
{
  "success": true,
  "message": "Operation completed successfully",
  "data": { /* response data */ }
}
```

### Error Response (4xx, 5xx)
```json
{
  "error": "Error title",
  "message": "Detailed error message",
  "details": [ /* validation errors if applicable */ ]
}
```

---

## Endpoints

### 1. Create Restaurant

**Endpoint:** `POST /restaurants`

**Description:** Create a new restaurant with validation

**Request Body:**
```json
{
  "name": "The Golden Fork",
  "address": "123 Main Street",
  "city": "New York",
  "phone": "+1-555-0101",
  "email": "contact@goldenfork.com",
  "opening_time": "11:00",
  "closing_time": "23:00",
  "total_tables": 12,
  "capacity": 80
}
```

**Validation Rules:**
- `name` (required): 2-255 characters
- `address` (optional): max 500 characters
- `city` (optional): max 100 characters
- `phone` (optional): valid phone format
- `email` (optional): valid email format
- `opening_time` (required): HH:MM format (00:00-23:59)
- `closing_time` (required): HH:MM format (00:00-23:59)
  - Must be after opening_time
- `total_tables` (required): > 0
- `capacity` (required): > 0, >= total_tables

**Success Response (201 Created):**
```json
{
  "success": true,
  "message": "Restaurant created successfully",
  "data": {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "name": "The Golden Fork",
    "address": "123 Main Street",
    "city": "New York",
    "phone": "+1-555-0101",
    "email": "contact@goldenfork.com",
    "opening_time": "11:00:00",
    "closing_time": "23:00:00",
    "total_tables": 12,
    "capacity": 80,
    "created_at": "2026-01-10T12:00:00.000Z",
    "updated_at": "2026-01-10T12:00:00.000Z"
  }
}
```

**Error Response (400 Bad Request):**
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
    },
    {
      "type": "field",
      "value": "25:00",
      "msg": "Opening time must be in HH:MM format (00:00-23:59)",
      "path": "opening_time",
      "location": "body"
    }
  ]
}
```

---

### 2. Get All Restaurants

**Endpoint:** `GET /restaurants`

**Description:** Retrieve all restaurants

**Query Parameters:** None

**Success Response (200 OK):**
```json
{
  "success": true,
  "data": [
    {
      "id": "550e8400-e29b-41d4-a716-446655440000",
      "name": "The Golden Fork",
      "address": "123 Main Street",
      "city": "New York",
      "phone": "+1-555-0101",
      "email": "contact@goldenfork.com",
      "opening_time": "11:00:00",
      "closing_time": "23:00:00",
      "total_tables": 12,
      "capacity": 80,
      "created_at": "2026-01-10T12:00:00.000Z",
      "updated_at": "2026-01-10T12:00:00.000Z"
    }
  ],
  "count": 1
}
```

---

### 3. Get Restaurant Details

**Endpoint:** `GET /restaurants/:restaurantId`

**Description:** Retrieve restaurant details with all associated tables

**Path Parameters:**
- `restaurantId` (required): UUID of the restaurant

**Success Response (200 OK):**
```json
{
  "success": true,
  "data": {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "name": "The Golden Fork",
    "address": "123 Main Street",
    "city": "New York",
    "phone": "+1-555-0101",
    "email": "contact@goldenfork.com",
    "opening_time": "11:00:00",
    "closing_time": "23:00:00",
    "total_tables": 12,
    "capacity": 80,
    "created_at": "2026-01-10T12:00:00.000Z",
    "updated_at": "2026-01-10T12:00:00.000Z",
    "tables": [
      {
        "id": "660e8400-e29b-41d4-a716-446655440000",
        "restaurant_id": "550e8400-e29b-41d4-a716-446655440000",
        "table_number": 1,
        "capacity": 4,
        "location": "Window",
        "is_available": true,
        "created_at": "2026-01-10T12:00:00.000Z",
        "updated_at": "2026-01-10T12:00:00.000Z"
      }
    ]
  }
}
```

**Error Response (404 Not Found):**
```json
{
  "error": "Restaurant not found"
}
```

---

### 4. Add Table to Restaurant

**Endpoint:** `POST /restaurants/:restaurantId/tables`

**Description:** Add a new table to a restaurant

**Path Parameters:**
- `restaurantId` (required): UUID of the restaurant

**Request Body:**
```json
{
  "table_number": 1,
  "capacity": 4,
  "location": "Window"
}
```

**Validation Rules:**
- `table_number` (required): positive integer, unique per restaurant
- `capacity` (required): 1-20 persons
- `location` (optional): max 100 characters

**Success Response (201 Created):**
```json
{
  "success": true,
  "message": "Table added successfully",
  "data": {
    "id": "660e8400-e29b-41d4-a716-446655440000",
    "restaurant_id": "550e8400-e29b-41d4-a716-446655440000",
    "table_number": 1,
    "capacity": 4,
    "location": "Window",
    "is_available": true,
    "created_at": "2026-01-10T12:00:00.000Z",
    "updated_at": "2026-01-10T12:00:00.000Z"
  }
}
```

**Error Response (400 Bad Request):**
```json
{
  "error": "Validation failed",
  "details": [
    {
      "type": "field",
      "value": 25,
      "msg": "Table capacity must be between 1 and 20",
      "path": "capacity",
      "location": "body"
    }
  ]
}
```

**Error Response (400 Duplicate Table):**
```json
{
  "error": "Validation failed",
  "details": ["Table number already exists for this restaurant"]
}
```

**Error Response (404 Not Found):**
```json
{
  "error": "Restaurant not found"
}
```

---

### 5. Get Available Tables

**Endpoint:** `GET /restaurants/:restaurantId/tables/available`

**Description:** Get all available tables for a restaurant, optionally filtered by minimum capacity

**Path Parameters:**
- `restaurantId` (required): UUID of the restaurant

**Query Parameters:**
- `capacity` (optional): Minimum required capacity (1-20)

**Example Requests:**
```
GET /restaurants/550e8400-e29b-41d4-a716-446655440000/tables/available
GET /restaurants/550e8400-e29b-41d4-a716-446655440000/tables/available?capacity=4
```

**Success Response (200 OK):**
```json
{
  "success": true,
  "data": [
    {
      "id": "660e8400-e29b-41d4-a716-446655440000",
      "restaurant_id": "550e8400-e29b-41d4-a716-446655440000",
      "table_number": 1,
      "capacity": 4,
      "location": "Window",
      "is_available": true,
      "created_at": "2026-01-10T12:00:00.000Z",
      "updated_at": "2026-01-10T12:00:00.000Z"
    },
    {
      "id": "770e8400-e29b-41d4-a716-446655440000",
      "restaurant_id": "550e8400-e29b-41d4-a716-446655440000",
      "table_number": 2,
      "capacity": 6,
      "location": "Center",
      "is_available": true,
      "created_at": "2026-01-10T12:00:00.000Z",
      "updated_at": "2026-01-10T12:00:00.000Z"
    }
  ],
  "count": 2
}
```

**Error Response (404 Not Found):**
```json
{
  "error": "Restaurant not found"
}
```

---

### 6. Get Restaurant Statistics

**Endpoint:** `GET /restaurants/:restaurantId/stats`

**Description:** Get statistics for a restaurant (reservation counts, table counts, etc.)

**Path Parameters:**
- `restaurantId` (required): UUID of the restaurant

**Success Response (200 OK):**
```json
{
  "success": true,
  "data": {
    "restaurant": {
      "id": "550e8400-e29b-41d4-a716-446655440000",
      "name": "The Golden Fork"
    },
    "stats": {
      "totalReservations": 15,
      "pendingReservations": 3,
      "confirmedReservations": 12,
      "totalTables": 12,
      "availableTables": 8
    }
  }
}
```

**Error Response (404 Not Found):**
```json
{
  "error": "Restaurant not found"
}
```

---

## Error Codes

| Code | Meaning | Description |
|------|---------|-------------|
| 200 | OK | Request succeeded |
| 201 | Created | Resource created successfully |
| 400 | Bad Request | Invalid input or validation failed |
| 404 | Not Found | Resource not found |
| 500 | Internal Server Error | Server error |

## Validation Error Details

Each validation error in the `details` array has the following structure:

```json
{
  "type": "field",          // Type of error
  "value": "invalid_value", // The invalid value provided
  "msg": "Error message",   // Human-readable error message
  "path": "field_name",     // Name of the field that failed validation
  "location": "body"        // Location of the parameter (body, query, params)
}
```

---

## Example cURL Requests

### Create Restaurant
```bash
curl -X POST http://localhost:3000/api/v1/restaurants \
  -H "Content-Type: application/json" \
  -d '{
    "name": "The Golden Fork",
    "address": "123 Main Street",
    "city": "New York",
    "phone": "+1-555-0101",
    "email": "contact@goldenfork.com",
    "opening_time": "11:00",
    "closing_time": "23:00",
    "total_tables": 12,
    "capacity": 80
  }'
```

### Get All Restaurants
```bash
curl -X GET http://localhost:3000/api/v1/restaurants
```

### Get Restaurant Details
```bash
curl -X GET http://localhost:3000/api/v1/restaurants/550e8400-e29b-41d4-a716-446655440000
```

### Add Table
```bash
curl -X POST http://localhost:3000/api/v1/restaurants/550e8400-e29b-41d4-a716-446655440000/tables \
  -H "Content-Type: application/json" \
  -d '{
    "table_number": 1,
    "capacity": 4,
    "location": "Window"
  }'
```

### Get Available Tables
```bash
curl -X GET "http://localhost:3000/api/v1/restaurants/550e8400-e29b-41d4-a716-446655440000/tables/available?capacity=4"
```

### Get Restaurant Statistics
```bash
curl -X GET http://localhost:3000/api/v1/restaurants/550e8400-e29b-41d4-a716-446655440000/stats
```

---

## Testing

Use Postman or similar tools with the example requests above. The API uses standard HTTP methods and status codes for easy integration.
