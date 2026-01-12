# Swagger Documentation Quick Start

## 🚀 Access Swagger UI

Once your API is running, access the interactive documentation:

### Local Development
```
http://localhost:3000/api-docs
```

### Docker Container
```
http://localhost:3000/api-docs
```

## 📋 What You'll See

The Swagger UI provides:

1. **Endpoint List** - All available API endpoints organized by tags
   - Restaurants
   - Reservations
   - Availability
   - Health

2. **Interactive Testing** - Try out endpoints directly
   - "Try it out" button on each endpoint
   - Fill in parameters and request body
   - Execute and see live responses

3. **Documentation** - Complete API reference
   - Parameter descriptions and validation rules
   - Request body schemas
   - Response schemas with examples
   - HTTP status codes explained

## 🎯 Common Tasks

### Test API Health
1. Click "GET /health"
2. Click "Try it out"
3. Click "Execute"
4. View response: `{"status": "OK", ...}`

### Create a Restaurant
1. Click "POST /restaurants"
2. Click "Try it out"
3. Fill in request body:
   ```json
   {
     "name": "The Golden Fork",
     "opening_time": "11:00",
     "closing_time": "23:00",
     "total_tables": 12,
     "capacity": 80
   }
   ```
4. Click "Execute"
5. Copy the returned `restaurant_id`

### Create a Reservation
1. Click "POST /restaurants/{restaurantId}/reservations"
2. Click "Try it out"
3. Enter `restaurantId` from above
4. Fill in request body:
   ```json
   {
     "customer_name": "John Doe",
     "phone": "+1-234-567-8900",
     "party_size": 4,
     "reservation_date": "2026-01-20",
     "start_time": "19:00",
     "duration_minutes": 90
   }
   ```
5. Click "Execute"

### Check Available Slots
1. Click "GET /restaurants/{restaurantId}/available-slots"
2. Click "Try it out"
3. Fill in query parameters:
   - `restaurantId`: from created restaurant
   - `date`: 2026-01-20
   - `partySize`: 4
   - `duration`: 90
4. Click "Execute"
5. View available time slots

## 💡 Pro Tips

### Download OpenAPI Spec
Click the download icon in the top right to download the OpenAPI JSON specification

### Try Different Responses
Click on response status codes (200, 404, etc.) to see different response schemas

### View Schemas
Scroll down to "Schemas" section to see all data models with their properties

### Export to Postman
1. Copy OpenAPI URL: `http://localhost:3000/api-docs.json`
2. Open Postman
3. Click Import → Link
4. Paste URL and import
5. Use in Postman for advanced testing

### Validate Parameters
Schema validation rules are displayed:
- Required fields marked with `*`
- Valid formats (email, UUID, date, etc.)
- Min/max values
- Enum options

## 🔗 Related Resources

- [Swagger Setup Details](SWAGGER_SETUP.md)
- [Full API Documentation](API_DOCUMENTATION.md)
- [Endpoint Reference](RESERVATION_ENDPOINTS.md)
- [Table Availability Service](TABLE_AVAILABILITY_SERVICE.md)

## 🆘 Troubleshooting

### Swagger UI Not Loading
- Ensure API is running: `npm run dev`
- Check browser console for errors
- Try hard refresh: Ctrl+Shift+R
- Verify port 3000 is accessible

### Endpoints Not Showing
- Rebuild TypeScript: `npm run build`
- Restart server
- Clear browser cache
- Check configuration in [src/config/swagger.ts](src/config/swagger.ts)

### "Try it out" Not Working
- Ensure CORS is configured if testing from different origin
- Check browser's developer tools console for errors
- Verify request body format matches schema

## 📚 Learn More

- [OpenAPI 3.0 Specification](https://swagger.io/specification/)
- [Swagger Documentation](https://swagger.io/docs/)
- [Interactive API Examples](API_DOCUMENTATION.md)
