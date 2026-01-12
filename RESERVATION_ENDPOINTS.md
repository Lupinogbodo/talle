# Reservation Management Endpoints

## Overview
Complete REST API for managing restaurant reservations with pagination, filtering, and comprehensive details.

---

## Endpoints

### 1. Create Reservation
**POST** `/api/v1/restaurants/:restaurantId/reservations`

Creates a new reservation with automatic table assignment and double-booking prevention.

#### Request
```json
{
  "customer_name": "John Doe",
  "phone": "+1-234-567-8900",
  "party_size": 4,
  "reservation_date": "2026-01-20",
  "start_time": "19:00",
  "duration_minutes": 90,
  "customer_email": "john@example.com",
  "special_requests": "Window seat preferred",
  "table_id": "optional-uuid"
}
```

#### Validation Rules
- **customer_name**: 2-255 characters (required)
- **phone**: 7-20 characters, regex pattern validation (required)
- **party_size**: Minimum 1 (required)
- **reservation_date**: YYYY-MM-DD format, must be future date (required)
- **start_time**: HH:MM format (required)
- **duration_minutes**: Minimum 1 minute (required)
- **customer_email**: Valid email format (optional)
- **special_requests**: Max 500 characters (optional)
- **table_id**: UUID format, if provided will verify table can accommodate party (optional)

#### Response (201 Created)
```json
{
  "success": true,
  "message": "Reservation created successfully",
  "data": {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "restaurant_id": "660e8400-e29b-41d4-a716-446655440000",
    "table_id": "770e8400-e29b-41d4-a716-446655440000",
    "customer_name": "John Doe",
    "customer_email": "john@example.com",
    "phone": "+1-234-567-8900",
    "party_size": 4,
    "reservation_date": "2026-01-20",
    "start_time": "19:00",
    "end_time": "20:30",
    "duration_minutes": 90,
    "special_requests": "Window seat preferred",
    "status": "pending",
    "created_at": "2026-01-10T14:30:00Z",
    "updated_at": "2026-01-10T14:30:00Z"
  }
}
```

#### Error Responses
- **400 Bad Request**: Validation failed (missing fields, invalid formats)
- **404 Not Found**: Restaurant not found
- **409 Conflict**: Table not available for selected time slot

---

### 2. List Restaurant Reservations
**GET** `/api/v1/restaurants/:restaurantId/reservations`

Lists all reservations for a restaurant with advanced filtering and pagination.

#### Query Parameters
| Parameter | Type | Default | Max | Description |
|-----------|------|---------|-----|-------------|
| date | string | - | - | Filter by YYYY-MM-DD (e.g., ?date=2026-01-20) |
| status | string | - | - | Filter by status: pending, confirmed, checked_in, completed, cancelled, no_show |
| limit | number | 20 | 100 | Results per page |
| offset | number | 0 | - | Number of results to skip |

#### Example Requests
```bash
# Get all reservations
GET /api/v1/restaurants/660e8400-e29b-41d4-a716-446655440000/reservations

# Get reservations for specific date, ordered by time
GET /api/v1/restaurants/660e8400-e29b-41d4-a716-446655440000/reservations?date=2026-01-20

# Get pending reservations with pagination
GET /api/v1/restaurants/660e8400-e29b-41d4-a716-446655440000/reservations?status=pending&limit=10&offset=0

# Combine filters
GET /api/v1/restaurants/660e8400-e29b-41d4-a716-446655440000/reservations?date=2026-01-20&status=confirmed&limit=50
```

#### Response (200 OK)
```json
{
  "success": true,
  "pagination": {
    "total": 45,
    "limit": 10,
    "offset": 0,
    "pages": 5,
    "current_page": 1
  },
  "data": [
    {
      "id": "550e8400-e29b-41d4-a716-446655440000",
      "restaurant_id": "660e8400-e29b-41d4-a716-446655440000",
      "table_id": "770e8400-e29b-41d4-a716-446655440000",
      "customer_name": "John Doe",
      "customer_email": "john@example.com",
      "phone": "+1-234-567-8900",
      "party_size": 4,
      "reservation_date": "2026-01-20",
      "start_time": "19:00",
      "end_time": "20:30",
      "duration_minutes": 90,
      "special_requests": "Window seat preferred",
      "status": "pending",
      "created_at": "2026-01-10T14:30:00Z",
      "updated_at": "2026-01-10T14:30:00Z",
      "table": {
        "id": "770e8400-e29b-41d4-a716-446655440000",
        "table_number": 5,
        "capacity": 4,
        "location": "Window"
      }
    }
  ]
}
```

#### Pagination Details
- **total**: Total number of reservations matching filters
- **limit**: Results per page (capped at 100)
- **offset**: Current offset into result set
- **pages**: Total number of pages
- **current_page**: Current page number (1-indexed)

#### Error Responses
- **400 Bad Request**: Invalid query parameters
- **404 Not Found**: Restaurant not found

---

### 3. Get Single Reservation
**GET** `/api/v1/reservations/:reservationId`

Retrieves a single reservation with full table and restaurant details.

#### Example Request
```bash
GET /api/v1/reservations/550e8400-e29b-41d4-a716-446655440000
```

#### Response (200 OK)
```json
{
  "success": true,
  "data": {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "restaurant_id": "660e8400-e29b-41d4-a716-446655440000",
    "table_id": "770e8400-e29b-41d4-a716-446655440000",
    "customer_name": "John Doe",
    "customer_email": "john@example.com",
    "phone": "+1-234-567-8900",
    "party_size": 4,
    "reservation_date": "2026-01-20",
    "start_time": "19:00",
    "end_time": "20:30",
    "duration_minutes": 90,
    "special_requests": "Window seat preferred",
    "status": "pending",
    "created_at": "2026-01-10T14:30:00Z",
    "updated_at": "2026-01-10T14:30:00Z",
    "table": {
      "id": "770e8400-e29b-41d4-a716-446655440000",
      "table_number": 5,
      "capacity": 4,
      "location": "Window"
    },
    "restaurant": {
      "id": "660e8400-e29b-41d4-a716-446655440000",
      "name": "The Italian Place",
      "address": "123 Main Street",
      "city": "New York",
      "phone": "+1-555-0123",
      "opening_time": "11:00",
      "closing_time": "23:00"
    }
  }
}
```

#### Error Responses
- **404 Not Found**: Reservation not found

---

### 4. Update Reservation Status
**PUT** `/api/v1/reservations/:reservationId`

Updates the status of a reservation with workflow validation.

#### Request
```json
{
  "status": "confirmed"
}
```

#### Valid Statuses and Transitions
| Current Status | Valid Next Status |
|---|---|
| pending | confirmed, cancelled |
| confirmed | checked_in, cancelled |
| checked_in | completed |
| completed | - (terminal state) |
| cancelled | - (terminal state) |
| no_show | - (terminal state) |

#### Response (200 OK)
```json
{
  "success": true,
  "message": "Reservation updated successfully",
  "data": {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "status": "confirmed",
    "updated_at": "2026-01-10T15:00:00Z"
  }
}
```

#### Error Responses
- **400 Bad Request**: Invalid status or invalid transition
- **404 Not Found**: Reservation not found

---

### 5. Cancel Reservation
**DELETE** `/api/v1/reservations/:reservationId`

Cancels a reservation (only allowed if status is PENDING or CONFIRMED).

#### Example Request
```bash
DELETE /api/v1/reservations/550e8400-e29b-41d4-a716-446655440000
```

#### Response (200 OK)
```json
{
  "success": true,
  "message": "Reservation cancelled successfully",
  "data": {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "status": "cancelled",
    "updated_at": "2026-01-10T15:30:00Z"
  }
}
```

#### Error Responses
- **400 Bad Request**: Cannot cancel reservation in current status
- **404 Not Found**: Reservation not found

---

## Features

### Double-Booking Prevention
- PostgreSQL transactions with row-level locking (FOR UPDATE)
- Prevents race conditions between concurrent requests
- Automatic re-checking of availability under lock

### Table Availability
- Automatic table selection based on party size
- Validates reservation fits within operating hours
- Checks for time conflicts (10-minute buffer by default)
- Returns available tables if none match

### Pagination
- Efficient large dataset handling
- Customizable limit (1-100, default 20)
- Total count and page information
- Current page calculation

### Filtering
- By reservation date (YYYY-MM-DD)
- By reservation status
- Automatic ordering by date and time
- Combinable filters

### Data Enrichment
- Includes table details (number, capacity, location)
- Includes restaurant details (name, address, hours, phone)
- Complete timestamp tracking

---

## Status Workflow

```
PENDING ──→ CONFIRMED ──→ CHECKED_IN ──→ COMPLETED
   ↓           ↓
CANCELLED  CANCELLED
```

- **PENDING**: Initial state, awaiting confirmation
- **CONFIRMED**: Reservation confirmed by restaurant
- **CHECKED_IN**: Guest has checked in
- **COMPLETED**: Reservation finished successfully
- **CANCELLED**: Reservation cancelled (from PENDING or CONFIRMED)
- **NO_SHOW**: Guest did not arrive (system-only, not transitionable)

---

## Common Use Cases

### Get Today's Reservations
```bash
GET /api/v1/restaurants/{restaurantId}/reservations?date=2026-01-10&limit=100
```

### Get Pending Reservations (Next 7 Days)
```bash
# Call multiple times with different dates
GET /api/v1/restaurants/{restaurantId}/reservations?status=pending&date=2026-01-10
GET /api/v1/restaurants/{restaurantId}/reservations?status=pending&date=2026-01-11
```

### Paginate Through All Reservations
```bash
# Page 1
GET /api/v1/restaurants/{restaurantId}/reservations?limit=20&offset=0

# Page 2
GET /api/v1/restaurants/{restaurantId}/reservations?limit=20&offset=20

# Page 3
GET /api/v1/restaurants/{restaurantId}/reservations?limit=20&offset=40
```

### Check Customer's Reservation
```bash
GET /api/v1/reservations/{reservationId}
```

### Confirm a Reservation
```bash
PUT /api/v1/reservations/{reservationId}
Content-Type: application/json

{
  "status": "confirmed"
}
```

---

## Error Handling

All errors follow a consistent format:

```json
{
  "error": "Error title",
  "message": "Detailed error message",
  "details": [
    {
      "field": "field_name",
      "message": "Validation message",
      "value": "submitted_value"
    }
  ]
}
```

---

## Rate Limiting & Best Practices

1. **Use pagination** for large datasets (limit max 100)
2. **Cache date queries** as reservations are stable
3. **Validate dates** client-side before submission (YYYY-MM-DD)
4. **Handle 409 conflicts** gracefully by showing available tables
5. **Respect status workflow** - don't attempt invalid transitions
6. **Include special_requests** for important customer notes

