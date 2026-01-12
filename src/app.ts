import express from 'express';
import { Request, Response } from 'express';
import swaggerUi from 'swagger-ui-express';
import { specs } from './config/swagger';
import restaurantRoutes from './routes/restaurants';
import reservationRoutes from './routes/reservations';
import { globalErrorHandler, notFoundHandler } from './middleware/errorHandler';

const app = express();

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Request logging middleware (in development)
if (process.env.NODE_ENV !== 'production') {
  app.use((req: Request, _res: Response, next) => {
    console.log(`[DEBUG] ${req.method} ${req.path}`, req.query);
    next();
  });
}

// Swagger Documentation
app.use('/api-docs', swaggerUi.serve);
app.get('/api-docs', swaggerUi.setup(specs, { swaggerOptions: { tryItOutEnabled: true } }));

// Swagger JSON endpoint
app.get('/api-docs.json', (_req: Request, res: Response) => {
  res.setHeader('Content-Type', 'application/json');
  res.send(specs);
});

/**
 * @swagger
 * /health:
 *   get:
 *     tags:
 *       - Health
 *     summary: Health check endpoint
 *     description: Returns the health status of the API server
 *     responses:
 *       200:
 *         description: Server is healthy
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 status:
 *                   type: string
 *                   example: OK
 *                 message:
 *                   type: string
 *                   example: Server is healthy
 *                 timestamp:
 *                   type: string
 *                   format: date-time
 */
app.get('/health', (_req: Request, res: Response) => {
  res.json({ status: 'OK', message: 'Server is healthy', timestamp: new Date() });
});

// API Routes
const apiPrefix = process.env.API_PREFIX || '/api/v1';
app.use(`${apiPrefix}`, restaurantRoutes);
app.use(`${apiPrefix}`, reservationRoutes);

// 404 handler (must be after all other routes)
app.use(notFoundHandler);

// Global error handler (must be last)
app.use(globalErrorHandler);

export default app;

