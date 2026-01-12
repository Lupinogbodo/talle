# Reservation Query API - Quick Reference

## Listing Reservations with Filtering & Pagination

### Endpoint
```
GET /api/v1/restaurants/:restaurantId/reservations
```

### Query Parameters

#### Date Filtering
```bash
# Get reservations for specific date (ordered by start_time)
GET /api/v1/restaurants/{id}/reservations?date=2026-01-20
```

#### Status Filtering
```bash
# Get only pending reservations
GET /api/v1/restaurants/{id}/reservations?status=pending

# Valid statuses:
# - pending
# - confirmed
# - checked_in
# - completed
# - cancelled
# - no_show
```

#### Pagination
```bash
# Limit results (default: 20, max: 100)
GET /api/v1/restaurants/{id}/reservations?limit=50

# Skip first N results
GET /api/v1/restaurants/{id}/reservations?limit=20&offset=20
```

#### Combined Filters
```bash
# Date + Status + Pagination
GET /api/v1/restaurants/{id}/reservations?date=2026-01-20&status=confirmed&limit=10&offset=0
```

### Response Structure
```json
{
  "success": true,
  "pagination": {
    "total": 45,           // Total matching results
    "limit": 10,           // Results per page
    "offset": 0,           // Current offset
    "pages": 5,            // Total pages
    "current_page": 1      // Current page number (1-indexed)
  },
  "data": [
    {
      "id": "...",
      "restaurant_id": "...",
      "table_id": "...",
      "customer_name": "John Doe",
      "phone": "+1-234-567-8900",
      "party_size": 4,
      "reservation_date": "2026-01-20",
      "start_time": "19:00",
      "end_time": "20:30",
      "status": "pending",
      "table": {
        "id": "...",
        "table_number": 5,
        "capacity": 4,
        "location": "Window"
      }
    }
  ]
}
```

---

## Getting Single Reservation Details

### Endpoint
```
GET /api/v1/reservations/:reservationId
```

### Response (Includes Restaurant Info)
```json
{
  "success": true,
  "data": {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "customer_name": "John Doe",
    "reservation_date": "2026-01-20",
    "start_time": "19:00",
    "status": "pending",
    "table": {
      "id": "...",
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

---

## Practical Examples

### Example 1: Daily Schedule (Today's Reservations)
```bash
curl -X GET "http://localhost:3000/api/v1/restaurants/660e8400-e29b-41d4-a716-446655440000/reservations?date=2026-01-10&limit=100"
```

**Response:** All reservations for today, ordered by time

### Example 2: Pending Confirmations
```bash
curl -X GET "http://localhost:3000/api/v1/restaurants/660e8400-e29b-41d4-a716-446655440000/reservations?status=pending&limit=20&offset=0"
```

**Response:** First 20 pending reservations needing confirmation

### Example 3: Pagination Through Large Dataset
```bash
# Page 1
curl "http://localhost:3000/api/v1/restaurants/660e8400-e29b-41d4-a716-446655440000/reservations?limit=50&offset=0"

# Page 2
curl "http://localhost:3000/api/v1/restaurants/660e8400-e29b-41d4-a716-446655440000/reservations?limit=50&offset=50"

# Page 3
curl "http://localhost:3000/api/v1/restaurants/660e8400-e29b-41d4-a716-446655440000/reservations?limit=50&offset=100"
```

### Example 4: Confirmed Reservations for Specific Date
```bash
curl -X GET "http://localhost:3000/api/v1/restaurants/660e8400-e29b-41d4-a716-446655440000/reservations?date=2026-01-25&status=confirmed&limit=100"
```

**Response:** All confirmed reservations for Jan 25th

### Example 5: Get Customer Details
```bash
curl -X GET "http://localhost:3000/api/v1/reservations/550e8400-e29b-41d4-a716-446655440000"
```

**Response:** Full reservation with restaurant and table information

---

## Sorting & Ordering

**Reservations are automatically ordered:**
1. By `reservation_date` (ASC - earliest first)
2. By `start_time` (ASC - earliest first)

**Example output for 2026-01-20:**
```
19:00 - John Doe (4 people) - Table 5
19:30 - Jane Smith (2 people) - Table 3
20:00 - Bob Johnson (6 people) - Table 1
```

---

## Validation & Error Handling

### Invalid Date Format
```bash
GET /api/v1/restaurants/{id}/reservations?date=01-20-2026
```
**Error Response (400):**
```json
{
  "error": "Validation failed",
  "details": [
    {
      "field": "date",
      "message": "Invalid date format (use YYYY-MM-DD)",
      "value": "01-20-2026"
    }
  ]
}
```

### Invalid Limit
```bash
GET /api/v1/restaurants/{id}/reservations?limit=500
```
**Error Response (400):**
```json
{
  "error": "Validation failed",
  "details": [
    {
      "field": "limit",
      "message": "Limit must be between 1 and 100",
      "value": "500"
    }
  ]
}
```

### Restaurant Not Found
```bash
GET /api/v1/restaurants/invalid-id/reservations
```
**Error Response (404):**
```json
{
  "error": "Restaurant not found"
}
```

---

## Performance Tips

1. **Use date filtering** for specific dates (much faster than pagination)
2. **Limit to 50-100** for large result sets
3. **Cache results** as reservation data is relatively stable
4. **Use offset carefully** - large offsets are slower
5. **Filter by status** to narrow down results before pagination

