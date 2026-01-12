# Swagger API Documentation Setup

This guide covers the Swagger/OpenAPI documentation integration for the Restaurant Reservation API.

## Overview

The API now includes interactive Swagger UI documentation accessible at:
- **Documentation UI**: `http://localhost:3000/api-docs`
- **OpenAPI JSON**: `http://localhost:3000/api-docs.json`

## Installation

### Step 1: Install Dependencies

The following packages have been added to `package.json`:

```bash
npm install
```

**New Dependencies:**
- `swagger-jsdoc`: ^6.2.8 - Converts JSDoc comments to OpenAPI spec
- `swagger-ui-express`: ^5.0.0 - Serves interactive Swagger UI

**Dev Dependencies:**
- `@types/swagger-jsdoc`: ^6.0.3
- `@types/swagger-ui-express`: ^4.1.5

### Step 2: Build and Start

```bash
# Build TypeScript
npm run build

# Start development server
npm run dev

# Start production server
npm start
```

## Accessing Documentation

### Interactive Swagger UI
1. Open browser: `http://localhost:3000/api-docs`
2. View all endpoints with descriptions
3. Try out endpoints with "Try it out" button
4. View request/response schemas
5. Download OpenAPI spec

### OpenAPI JSON
Access raw OpenAPI specification:
```
http://localhost:3000/api-docs.json
```

Use this for:
- Automated client generation
- Import into Postman
- API documentation tools
- CI/CD pipelines

## Configuration Details

### Swagger Configuration File
Location: `src/config/swagger.ts`

**Key Components:**
- **OpenAPI Version**: 3.0.0
- **API Info**: Title, version, description
- **Servers**: Development and production URLs
- **Components**: Reusable schemas (Restaurant, Table, Reservation)
- **Tags**: Endpoint categorization (Restaurants, Reservations, Availability, Health)

### Defined Schemas

The configuration includes comprehensive schemas:

#### Restaurant Schema
- Required: `name`, `opening_time`, `closing_time`, `total_tables`, `capacity`
- Optional: `address`, `city`, `phone`, `email`
- Properties: UUID, timestamps, validation patterns

#### Table Schema
- Required: `table_number`, `capacity`
- Properties: Status, restaurant association

#### Reservation Schema
- Required: `customer_name`, `phone`, `party_size`, `reservation_date`, `start_time`, `duration_minutes`
- Optional: `customer_email`, `special_requests`, `table_id`
- Enum: `status` (pending, confirmed, checked_in, completed, cancelled, no_show)

#### AvailableSlot Schema
- Properties: `startTime`, `endTime`, `availableTables`

## Route Documentation

### JSDoc Comments in Routes

All routes now include `@swagger` JSDoc comments:

**Example - Create Restaurant:**
```typescript
/**
 * @swagger
 * /restaurants:
 *   post:
 *     tags:
 *       - Restaurants
 *     summary: Create a new restaurant
 *     description: Creates a new restaurant with validation
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/Restaurant'
 *     responses:
 *       201:
 *         description: Restaurant created successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/SuccessResponse'
 *       400:
 *         description: Validation error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
```

### Route Files with Documentation

#### Restaurant Routes (`src/routes/restaurants.ts`)
- POST `/restaurants` - Create restaurant
- GET `/restaurants` - List all restaurants
- GET `/restaurants/{id}` - Get restaurant details
- POST `/restaurants/{id}/tables` - Add table
- GET `/restaurants/{id}/tables/available` - Get available tables
- GET `/restaurants/{id}/stats` - Get statistics

#### Reservation Routes (`src/routes/reservations.ts`)
- POST `/restaurants/{id}/reservations` - Create reservation
- GET `/restaurants/{id}/reservations` - List reservations (with filtering)
- GET `/restaurants/{id}/available-slots` - Get available slots
- GET `/reservations/{id}` - Get reservation details
- PUT `/reservations/{id}` - Update status
- DELETE `/reservations/{id}` - Cancel reservation

#### Health Check (`src/app.ts`)
- GET `/health` - Server health status

## API Endpoint Examples

### Using Swagger UI

1. **Create a Restaurant**
   - Navigate to `/api-docs`
   - Expand "Restaurants" section
   - Click "POST /restaurants"
   - Click "Try it out"
   - Fill in request body
   - Click "Execute"

2. **Get Available Slots**
   - Expand "Availability" section
   - Click "GET /restaurants/{restaurantId}/available-slots"
   - Enter parameters (date, partySize, duration)
   - Click "Execute"

### Using cURL

```bash
# Create restaurant
curl -X POST http://localhost:3000/api/v1/restaurants \
  -H "Content-Type: application/json" \
  -d '{
    "name": "The Golden Fork",
    "opening_time": "11:00",
    "closing_time": "23:00",
    "total_tables": 12,
    "capacity": 80
  }'

# Get restaurants
curl http://localhost:3000/api/v1/restaurants

# Create reservation
curl -X POST http://localhost:3000/api/v1/restaurants/{restaurantId}/reservations \
  -H "Content-Type: application/json" \
  -d '{
    "customer_name": "John Doe",
    "phone": "+1-234-567-8900",
    "party_size": 4,
    "reservation_date": "2026-01-20",
    "start_time": "19:00",
    "duration_minutes": 90
  }'
```

## Postman Integration

### Import OpenAPI Spec

1. Open Postman
2. Click "Import"
3. Select "Link" tab
4. Enter: `http://localhost:3000/api-docs.json`
5. Click "Continue"
6. Review and "Import"

### Use Imported Collection

- All endpoints automatically imported
- Parameters pre-configured
- Response schemas available
- Generate code snippets

## Development Workflow

### Adding New Endpoints

1. **Create Route** in `src/routes/` file
2. **Add JSDoc Comment** with `@swagger` tag
3. **Document Parameters** with schema references
4. **Document Responses** with status codes and schemas
5. **Build and Reload** - Swagger auto-updates

### Example: New Endpoint

```typescript
/**
 * @swagger
 * /restaurants/{restaurantId}/reviews:
 *   post:
 *     tags:
 *       - Restaurants
 *     summary: Add restaurant review
 *     parameters:
 *       - in: path
 *         name: restaurantId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               rating:
 *                 type: integer
 *                 minimum: 1
 *                 maximum: 5
 *               comment:
 *                 type: string
 *     responses:
 *       201:
 *         description: Review created
 */
router.post('/:restaurantId/reviews', (req, res) => {
  // Implementation
});
```

## Customization

### Modify Server URLs

Edit `src/config/swagger.ts`:

```typescript
servers: [
  {
    url: 'http://localhost:3000/api/v1',
    description: 'Development server',
  },
  {
    url: 'https://api.example.com/api/v1',
    description: 'Production server',
  },
  {
    url: 'https://staging-api.example.com/api/v1',
    description: 'Staging server',
  },
],
```

### Add Authentication

Example for JWT Bearer token:

```typescript
components: {
  securitySchemes: {
    bearerAuth: {
      type: 'http',
      scheme: 'bearer',
      bearerFormat: 'JWT',
    },
  },
}

// In route:
/**
 * @swagger
 * /protected-endpoint:
 *   get:
 *     security:
 *       - bearerAuth: []
 */
```

### Add Tags

Organize endpoints by adding tags:

```typescript
tags: [
  {
    name: 'Restaurants',
    description: 'Restaurant management endpoints',
  },
  {
    name: 'Reservations',
    description: 'Reservation management endpoints',
  },
]

// In routes:
/**
 * @swagger
 * /endpoint:
 *   get:
 *     tags:
 *       - Restaurants
 */
```

## Advanced Features

### Response Schemas

Link responses to predefined schemas:

```typescript
/**
 * @swagger
 * /endpoint:
 *   get:
 *     responses:
 *       200:
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Restaurant'
 */
```

### Query Parameters

Document query parameters:

```typescript
/**
 * @swagger
 * /endpoint:
 *   get:
 *     parameters:
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 20
 *       - in: query
 *         name: offset
 *         schema:
 *           type: integer
 *           default: 0
 */
```

### Multiple Content Types

```typescript
requestBody:
  content:
    application/json:
      schema:
        $ref: '#/components/schemas/Restaurant'
    application/x-www-form-urlencoded:
      schema:
        $ref: '#/components/schemas/Restaurant'
```

## Troubleshooting

### Swagger UI Not Loading

**Problem**: Cannot access `/api-docs`

**Solutions**:
```bash
# Ensure dependencies installed
npm install swagger-jsdoc swagger-ui-express

# Rebuild TypeScript
npm run build

# Check app.ts imports swagger
import swaggerUi from 'swagger-ui-express';
```

### Routes Not Appearing in Docs

**Problem**: JSDoc comments not showing in Swagger UI

**Solutions**:
1. Verify `@swagger` comment format
2. Check config `apis` path matches files:
   ```typescript
   apis: ['./src/routes/*.ts', './src/app.ts']
   ```
3. Restart development server
4. Hard refresh browser (Ctrl+Shift+R)

### Schema References Not Working

**Problem**: `$ref` showing as undefined

**Solutions**:
1. Verify schema defined in `swagger.ts` components
2. Use exact schema name: `#/components/schemas/SchemaName`
3. Check spelling matches exactly

## Best Practices

1. **Keep Descriptions Clear**: Write descriptive endpoint summaries
2. **Use Reusable Schemas**: Reference schemas, don't duplicate definitions
3. **Document All Responses**: Include error responses (400, 404, 500)
4. **Add Examples**: Include example request/response bodies
5. **Maintain Consistency**: Follow same documentation pattern
6. **Version API**: Update when endpoints change
7. **Review OpenAPI**: Validate spec at `https://editor.swagger.io`

## OpenAPI Spec Validation

Validate your spec at:
- **Swagger Editor**: https://editor.swagger.io
- **Swagger Inspector**: https://inspector.swagger.io

1. Copy content from `http://localhost:3000/api-docs.json`
2. Paste into Swagger Editor
3. Review any warnings or errors
4. Fix issues as indicated

## Resources

- [Swagger Official Docs](https://swagger.io/docs/)
- [OpenAPI 3.0 Specification](https://swagger.io/specification/)
- [swagger-jsdoc Documentation](https://github.com/Surnet/swagger-jsdoc)
- [swagger-ui-express Documentation](https://github.com/scottie1984/swagger-ui-express)
- [JSDoc Reference](https://jsdoc.app/)

## Related Files

- Configuration: [src/config/swagger.ts](src/config/swagger.ts)
- Main App: [src/app.ts](src/app.ts)
- Restaurant Routes: [src/routes/restaurants.ts](src/routes/restaurants.ts)
- Reservation Routes: [src/routes/reservations.ts](src/routes/reservations.ts)
