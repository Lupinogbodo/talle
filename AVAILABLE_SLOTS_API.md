# Available Time Slots API

## Overview
The Available Slots endpoint calculates and returns all available time slots for making a reservation at a restaurant for a specific date, party size, and duration.

---

## Endpoint

### Get Available Time Slots
**GET** `/api/v1/restaurants/:restaurantId/available-slots`

Calculates available time slots for a given date, party size, and reservation duration.

#### Query Parameters
| Parameter | Type | Required | Format | Description |
|-----------|------|----------|--------|-------------|
| date | string | ✅ Yes | YYYY-MM-DD | Reservation date (must be future date) |
| partySize | integer | ✅ Yes | ≥ 1 | Number of people in the party |
| duration | integer | ✅ Yes | ≥ 1 | Reservation duration in minutes |

#### Example Requests

```bash
# Basic request
GET /api/v1/restaurants/660e8400-e29b-41d4-a716-446655440000/available-slots?date=2026-01-20&partySize=4&duration=120

# For 2 people, 90-minute reservation
GET /api/v1/restaurants/660e8400-e29b-41d4-a716-446655440000/available-slots?date=2026-01-25&partySize=2&duration=90

# For large party
GET /api/v1/restaurants/660e8400-e29b-41d4-a716-446655440000/available-slots?date=2026-02-14&partySize=8&duration=150
```

#### Response (200 OK)
```json
{
  "success": true,
  "data": {
    "date": "2026-01-20",
    "partySize": 4,
    "duration": 120,
    "restaurantHours": {
      "opening": "11:00",
      "closing": "23:00"
    },
    "availableSlots": [
      {
        "startTime": "11:00",
        "endTime": "13:00",
        "availableTables": [
          {
            "id": "770e8400-e29b-41d4-a716-446655440000",
            "tableNumber": 1,
            "capacity": 4,
            "location": "Window"
          },
          {
            "id": "880e8400-e29b-41d4-a716-446655440001",
            "tableNumber": 3,
            "capacity": 6,
            "location": "Main dining area"
          }
        ]
      },
      {
        "startTime": "11:30",
        "endTime": "13:30",
        "availableTables": [
          {
            "id": "770e8400-e29b-41d4-a716-446655440000",
            "tableNumber": 1,
            "capacity": 4,
            "location": "Window"
          }
        ]
      },
      {
        "startTime": "12:00",
        "endTime": "14:00",
        "availableTables": [
          {
            "id": "880e8400-e29b-41d4-a716-446655440001",
            "tableNumber": 3,
            "capacity": 6,
            "location": "Main dining area"
          }
        ]
      }
    ],
    "totalAvailableSlots": 28
  }
}
```

#### Response Structure
- **date**: The requested reservation date
- **partySize**: The requested party size
- **duration**: The requested reservation duration in minutes
- **restaurantHours**: Restaurant opening and closing times
- **availableSlots**: Array of available time slots
  - **startTime**: HH:MM format
  - **endTime**: HH:MM format
  - **availableTables**: Array of tables that can accommodate the party at this time slot
    - **id**: UUID of the table
    - **tableNumber**: Display number
    - **capacity**: Maximum capacity of the table
    - **location**: Physical location in the restaurant
- **totalAvailableSlots**: Total number of available slots

---

## How It Works

### Time Slot Calculation
1. **Generate slots**: 30-minute intervals from opening to closing time
2. **Validate duration**: Only include slots where `startTime + duration ≤ closingTime`
3. **Filter tables**: Only include tables with capacity ≥ partySize
4. **Check availability**: Exclude slots that conflict with existing confirmed/checked-in reservations

### Buffer Time
- **10-minute buffer** between reservations to account for guest turnover
- Example: If a reservation ends at 19:00, the next slot can't start until 19:10

### Table Matching
- A table is available for a slot if it can accommodate the party size
- And it has no conflicting reservations during the requested time (plus buffer)

### Slot Intervals
- Slots are generated at **30-minute intervals**
- Example: 11:00, 11:30, 12:00, 12:30, etc.

---

## Use Cases

### Use Case 1: Check Availability for Specific Date
```bash
curl -X GET "http://localhost:3000/api/v1/restaurants/{id}/available-slots?date=2026-02-14&partySize=2&duration=120"
```

**Result:** User can see all available slots for Valentine's Day

---

### Use Case 2: Find Slots for Large Party
```bash
curl -X GET "http://localhost:3000/api/v1/restaurants/{id}/available-slots?date=2026-01-25&partySize=10&duration=180"
```

**Result:** All time slots where a table can seat 10+ people

---

### Use Case 3: Check Early Dinner Availability
```bash
curl -X GET "http://localhost:3000/api/v1/restaurants/{id}/available-slots?date=2026-01-20&partySize=4&duration=90"

# Then user can filter results to only slots starting before 18:00
```

---

### Use Case 4: Suggest Alternative Durations
```bash
# Try 90 minutes
curl "...?date=2026-01-20&partySize=4&duration=90"

# If no slots, try 60 minutes
curl "...?date=2026-01-20&partySize=4&duration=60"
```

---

## Error Responses

### Invalid Date Format (400)
```bash
GET /api/v1/restaurants/{id}/available-slots?date=01-20-2026&partySize=4&duration=120
```

**Response:**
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

---

### Past Date (400)
```bash
GET /api/v1/restaurants/{id}/available-slots?date=2025-01-20&partySize=4&duration=120
```

**Response:**
```json
{
  "error": "Validation failed",
  "details": [
    {
      "field": "date",
      "message": "Date must be in the future",
      "value": "2025-01-20"
    }
  ]
}
```

---

### Invalid Party Size (400)
```bash
GET /api/v1/restaurants/{id}/available-slots?date=2026-01-20&partySize=0&duration=120
```

**Response:**
```json
{
  "error": "Validation failed",
  "details": [
    {
      "field": "partySize",
      "message": "Party size must be at least 1",
      "value": "0"
    }
  ]
}
```

---

### Party Size Too Large (400)
```bash
GET /api/v1/restaurants/{id}/available-slots?date=2026-01-20&partySize=100&duration=120
```

**Response:**
```json
{
  "error": "No tables available for this party size",
  "details": {
    "partySize": 100,
    "largestTableCapacity": 8
  }
}
```

---

### Restaurant Not Found (404)
```bash
GET /api/v1/restaurants/invalid-uuid/available-slots?date=2026-01-20&partySize=4&duration=120
```

**Response:**
```json
{
  "error": "Restaurant not found"
}
```

---

## Examples

### Example 1: Quick Booking Check

**Request:**
```bash
curl "http://localhost:3000/api/v1/restaurants/660e8400-e29b-41d4-a716-446655440000/available-slots?date=2026-01-20&partySize=4&duration=90"
```

**Response (first 3 slots):**
```json
{
  "success": true,
  "data": {
    "date": "2026-01-20",
    "partySize": 4,
    "duration": 90,
    "restaurantHours": {
      "opening": "11:00",
      "closing": "23:00"
    },
    "availableSlots": [
      {
        "startTime": "11:00",
        "endTime": "12:30",
        "availableTables": [
          {"tableNumber": 1, "capacity": 4, "location": "Window"},
          {"tableNumber": 3, "capacity": 6, "location": "Main"}
        ]
      },
      {
        "startTime": "11:30",
        "endTime": "13:00",
        "availableTables": [
          {"tableNumber": 1, "capacity": 4, "location": "Window"}
        ]
      },
      {
        "startTime": "12:00",
        "endTime": "13:30",
        "availableTables": [
          {"tableNumber": 3, "capacity": 6, "location": "Main"},
          {"tableNumber": 5, "capacity": 8, "location": "Back"}
        ]
      }
    ],
    "totalAvailableSlots": 18
  }
}
```

---

### Example 2: Using cURL with jq

```bash
#!/bin/bash

RESTAURANT_ID="660e8400-e29b-41d4-a716-446655440000"
DATE="2026-01-20"
PARTY_SIZE=4
DURATION=120

curl -s "http://localhost:3000/api/v1/restaurants/$RESTAURANT_ID/available-slots?date=$DATE&partySize=$PARTY_SIZE&duration=$DURATION" | \
jq '.data | {
  date,
  partySize,
  availableCount: .totalAvailableSlots,
  firstAvailableSlot: .availableSlots[0]
}'
```

**Output:**
```json
{
  "date": "2026-01-20",
  "partySize": 4,
  "availableCount": 18,
  "firstAvailableSlot": {
    "startTime": "11:00",
    "endTime": "12:30",
    "availableTables": [...]
  }
}
```

---

### Example 3: Python Script to Find Best Time

```python
#!/usr/bin/env python3

import requests
import json

BASE_URL = "http://localhost:3000/api/v1"
RESTAURANT_ID = "660e8400-e29b-41d4-a716-446655440000"

# Get available slots
response = requests.get(
    f"{BASE_URL}/restaurants/{RESTAURANT_ID}/available-slots",
    params={
        "date": "2026-01-20",
        "partySize": 4,
        "duration": 120
    }
)

data = response.json()["data"]

# Find slots with most available tables
slots_with_options = [
    slot for slot in data["availableSlots"]
    if len(slot["availableTables"]) >= 2
]

# Show best options
for slot in slots_with_options[:5]:
    print(f"{slot['startTime']} - {slot['endTime']}: "
          f"{len(slot['availableTables'])} tables available")
```

---

## Performance Characteristics

### Query Performance
- **Restaurant lookup**: Index on `restaurants.id` - O(1)
- **Table lookup**: Index on `tables.restaurant_id` - O(n_tables)
- **Reservation lookup**: Index on `reservations.restaurant_id, reservation_date` - O(n_reservations)
- **Slot calculation**: In-memory - O(n_slots × n_suitable_tables × n_reservations)

### Optimization Tips
1. **Suitable tables**: Smaller number = faster calculation
2. **Reservations**: Fewer confirmed/checked-in = faster
3. **Duration**: Longer duration = fewer slots to calculate

---

## Integration Examples

### React Component
```javascript
function AvailableSlots({ restaurantId, date, partySize, duration }) {
  const [slots, setSlots] = useState([]);
  
  useEffect(() => {
    fetch(`/api/v1/restaurants/${restaurantId}/available-slots?` +
          `date=${date}&partySize=${partySize}&duration=${duration}`)
      .then(res => res.json())
      .then(data => setSlots(data.data.availableSlots));
  }, [restaurantId, date, partySize, duration]);
  
  return slots.map(slot => (
    <TimeSlot key={slot.startTime} slot={slot} />
  ));
}
```

### Node.js/Express
```javascript
app.get('/check-availability', async (req, res) => {
  const { restaurantId, date, partySize, duration } = req.query;
  
  const response = await fetch(
    `http://localhost:3000/api/v1/restaurants/${restaurantId}/available-slots?` +
    `date=${date}&partySize=${partySize}&duration=${duration}`
  );
  
  const { data } = await response.json();
  res.json(data.availableSlots);
});
```

---

## Related Endpoints

- **Create Reservation**: [POST /api/v1/restaurants/:restaurantId/reservations](RESERVATION_ENDPOINTS.md)
- **List Reservations**: [GET /api/v1/restaurants/:restaurantId/reservations](RESERVATION_ENDPOINTS.md)
- **Get Reservation**: [GET /api/v1/reservations/:reservationId](RESERVATION_ENDPOINTS.md)

