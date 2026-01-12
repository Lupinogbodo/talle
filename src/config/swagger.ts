import swaggerJsDoc from 'swagger-jsdoc';

const swaggerOptions: swaggerJsDoc.Options = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'Restaurant Reservation API',
      version: '1.0.0',
      description: 'A comprehensive REST API for managing restaurant reservations and table availability',
      contact: {
        name: 'API Support',
        email: 'support@restaurantapi.com',
      },
      license: {
        name: 'ISC',
      },
    },
    servers: [
      {
        url: 'http://localhost:3000/api/v1',
        description: 'Development server',
      },
      {
        url: 'https://api.restaurantreservation.com/api/v1',
        description: 'Production server',
      },
    ],
    components: {
      schemas: {
        Restaurant: {
          type: 'object',
          required: ['name', 'opening_time', 'closing_time', 'total_tables', 'capacity'],
          properties: {
            id: {
              type: 'string',
              format: 'uuid',
              description: 'Restaurant unique identifier',
            },
            name: {
              type: 'string',
              minLength: 2,
              maxLength: 255,
              description: 'Restaurant name',
            },
            address: {
              type: 'string',
              maxLength: 500,
              description: 'Street address',
            },
            city: {
              type: 'string',
              maxLength: 100,
              description: 'City name',
            },
            phone: {
              type: 'string',
              pattern: '^[\\d\\+\\-\\(\\)\\s]+$',
              description: 'Contact phone number',
            },
            email: {
              type: 'string',
              format: 'email',
              description: 'Contact email address',
            },
            opening_time: {
              type: 'string',
              pattern: '^([0-1][0-9]|2[0-3]):[0-5][0-9]$',
              description: 'Opening time in HH:MM format',
            },
            closing_time: {
              type: 'string',
              pattern: '^([0-1][0-9]|2[0-3]):[0-5][0-9]$',
              description: 'Closing time in HH:MM format',
            },
            total_tables: {
              type: 'integer',
              minimum: 1,
              description: 'Total number of tables',
            },
            capacity: {
              type: 'integer',
              minimum: 1,
              description: 'Total seating capacity',
            },
            created_at: {
              type: 'string',
              format: 'date-time',
              description: 'Creation timestamp',
            },
            updated_at: {
              type: 'string',
              format: 'date-time',
              description: 'Last update timestamp',
            },
          },
        },
        Table: {
          type: 'object',
          required: ['table_number', 'capacity'],
          properties: {
            id: {
              type: 'string',
              format: 'uuid',
              description: 'Table unique identifier',
            },
            restaurant_id: {
              type: 'string',
              format: 'uuid',
              description: 'Associated restaurant ID',
            },
            table_number: {
              type: 'integer',
              minimum: 1,
              description: 'Table number',
            },
            capacity: {
              type: 'integer',
              minimum: 1,
              description: 'Table seating capacity',
            },
            status: {
              type: 'string',
              enum: ['available', 'occupied', 'reserved'],
              description: 'Current table status',
            },
            created_at: {
              type: 'string',
              format: 'date-time',
              description: 'Creation timestamp',
            },
            updated_at: {
              type: 'string',
              format: 'date-time',
              description: 'Last update timestamp',
            },
          },
        },
        Reservation: {
          type: 'object',
          required: [
            'customer_name',
            'phone',
            'party_size',
            'reservation_date',
            'start_time',
            'duration_minutes',
          ],
          properties: {
            id: {
              type: 'string',
              format: 'uuid',
              description: 'Reservation unique identifier',
            },
            restaurant_id: {
              type: 'string',
              format: 'uuid',
              description: 'Associated restaurant ID',
            },
            table_id: {
              type: 'string',
              format: 'uuid',
              description: 'Assigned table ID',
            },
            customer_name: {
              type: 'string',
              minLength: 2,
              maxLength: 255,
              description: 'Customer full name',
            },
            customer_email: {
              type: 'string',
              format: 'email',
              description: 'Customer email address',
            },
            phone: {
              type: 'string',
              pattern: '^[\\d\\+\\-\\(\\)\\s]+$',
              description: 'Customer phone number',
            },
            party_size: {
              type: 'integer',
              minimum: 1,
              description: 'Number of guests',
            },
            reservation_date: {
              type: 'string',
              format: 'date',
              description: 'Reservation date in YYYY-MM-DD format',
            },
            start_time: {
              type: 'string',
              pattern: '^([0-1][0-9]|2[0-3]):[0-5][0-9]$',
              description: 'Start time in HH:MM format',
            },
            end_time: {
              type: 'string',
              pattern: '^([0-1][0-9]|2[0-3]):[0-5][0-9]$',
              description: 'End time in HH:MM format',
            },
            duration_minutes: {
              type: 'integer',
              minimum: 1,
              description: 'Reservation duration in minutes',
            },
            special_requests: {
              type: 'string',
              maxLength: 500,
              description: 'Special requests or notes',
            },
            status: {
              type: 'string',
              enum: ['pending', 'confirmed', 'checked_in', 'completed', 'cancelled', 'no_show'],
              description: 'Reservation status',
            },
            created_at: {
              type: 'string',
              format: 'date-time',
              description: 'Creation timestamp',
            },
            updated_at: {
              type: 'string',
              format: 'date-time',
              description: 'Last update timestamp',
            },
          },
        },
        AvailableSlot: {
          type: 'object',
          properties: {
            startTime: {
              type: 'string',
              pattern: '^([0-1][0-9]|2[0-3]):[0-5][0-9]$',
              description: 'Slot start time',
            },
            endTime: {
              type: 'string',
              pattern: '^([0-1][0-9]|2[0-3]):[0-5][0-9]$',
              description: 'Slot end time',
            },
            availableTables: {
              type: 'integer',
              description: 'Number of available tables in this slot',
            },
          },
        },
        Error: {
          type: 'object',
          properties: {
            error: {
              type: 'string',
              description: 'Error type',
            },
            message: {
              type: 'string',
              description: 'Error message',
            },
            details: {
              type: 'array',
              items: {
                type: 'object',
              },
              description: 'Additional error details',
            },
          },
        },
        SuccessResponse: {
          type: 'object',
          properties: {
            success: {
              type: 'boolean',
              description: 'Operation success status',
            },
            message: {
              type: 'string',
              description: 'Response message',
            },
            data: {
              type: 'object',
              description: 'Response data',
            },
          },
        },
      },
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
          description: 'JWT authentication token (for future implementation)',
        },
      },
    },
    tags: [
      {
        name: 'Restaurants',
        description: 'Restaurant management endpoints',
      },
      {
        name: 'Reservations',
        description: 'Reservation management endpoints',
      },
      {
        name: 'Availability',
        description: 'Table availability endpoints',
      },
      {
        name: 'Health',
        description: 'Health check endpoints',
      },
    ],
  },
  apis: ['./src/routes/*.ts', './src/app.ts'],
};

export const specs = swaggerJsDoc(swaggerOptions);
