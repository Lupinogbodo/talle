# Docker Setup Guide

This guide explains how to build, configure, and run the Restaurant Reservation API using Docker and Docker Compose.

## Project Structure

```
├── Dockerfile              # Multi-stage build for the API
├── docker-compose.yml      # Orchestrates API, PostgreSQL, and Redis
├── .dockerignore           # Files to exclude from Docker build
└── .env.example            # Example environment variables
```

## Prerequisites

- Docker (version 20.10+)
- Docker Compose (version 1.29+)
- Git

## Quick Start

### 1. Clone and Setup

```bash
# Clone the repository
git clone <repository-url>
cd talle

# Copy environment file and customize if needed
cp .env.example .env
```

### 2. Build and Start Services

```bash
# Build images and start all services
docker-compose up -d

# View logs
docker-compose logs -f

# View specific service logs
docker-compose logs -f api
docker-compose logs -f postgres
docker-compose logs -f redis
```

### 3. Verify Services Are Running

```bash
# Check service status
docker-compose ps

# Test API health
curl http://localhost:3000/health

# Test PostgreSQL
docker-compose exec postgres psql -U postgres -d restaurant_db -c "SELECT 1"

# Test Redis
docker-compose exec redis redis-cli -a redis_password PING
```

## Configuration

### Environment Variables

Create a `.env` file in the project root with your custom values:

```env
# Server Configuration
NODE_ENV=production
PORT=3000

# Database Configuration
DB_HOST=postgres
DB_PORT=5432
DB_NAME=restaurant_db
DB_USER=postgres
DB_PASSWORD=your_secure_password
DB_POOL_MAX=20
DB_IDLE_TIMEOUT=30000
DB_CONNECTION_TIMEOUT=2000

# API Configuration
API_PREFIX=/api/v1
JWT_SECRET=your_strong_jwt_secret_key
JWT_EXPIRATION=24h

# Redis Configuration
REDIS_HOST=redis
REDIS_PORT=6379
REDIS_PASSWORD=your_secure_redis_password
REDIS_DB=0
```

### Service Configuration Details

#### PostgreSQL Service
- **Image**: postgres:15-alpine
- **Port**: 5432
- **Data Persistence**: `postgres_data` volume
- **Health Check**: Every 10s, 5 retries
- **Auto-initialization**: Runs SQL files from `src/database/` on first startup

#### Redis Service
- **Image**: redis:7-alpine
- **Port**: 6379
- **Data Persistence**: `redis_data` volume
- **Authentication**: Password-protected
- **Health Check**: Every 10s, 5 retries

#### API Service
- **Type**: Node.js application (TypeScript compiled)
- **Port**: 3000
- **Build**: Multi-stage Docker build
- **Health Check**: HTTP GET to `/health` endpoint
- **Dependencies**: Starts only after PostgreSQL and Redis are healthy

## Docker Commands

### Build Images

```bash
# Build all images
docker-compose build

# Build specific service
docker-compose build api

# Build without cache
docker-compose build --no-cache
```

### Start Services

```bash
# Start in background
docker-compose up -d

# Start in foreground (Ctrl+C to stop)
docker-compose up

# Start specific service
docker-compose up -d postgres api
```

### Stop Services

```bash
# Stop all services
docker-compose stop

# Stop specific service
docker-compose stop postgres

# Stop and remove containers
docker-compose down

# Remove everything including volumes (WARNING: deletes data)
docker-compose down -v
```

### Execute Commands

```bash
# Run command in container
docker-compose exec api npm run build

# Access PostgreSQL CLI
docker-compose exec postgres psql -U postgres -d restaurant_db

# Access Redis CLI
docker-compose exec redis redis-cli -a redis_password

# View API logs
docker-compose logs -f api --tail=100
```

### Development Workflow

```bash
# Start all services
docker-compose up -d

# Watch application logs
docker-compose logs -f api

# After making code changes, rebuild
docker-compose build api
docker-compose up -d api

# Run tests in container
docker-compose exec api npm test

# Run database migrations
docker-compose exec api npm run migrate
```

## Database Management

### Initialize Database

The database is automatically initialized on first startup using:
- `src/database/schema.sql` - Creates tables
- `src/database/seeds/sample_data.sql` - Inserts sample data

### Backup Database

```bash
# Backup PostgreSQL
docker-compose exec postgres pg_dump -U postgres -d restaurant_db > backup.sql

# Restore PostgreSQL
cat backup.sql | docker-compose exec -T postgres psql -U postgres -d restaurant_db
```

### Reset Database

```bash
# WARNING: This deletes all data
docker-compose down -v
docker-compose up -d postgres

# Wait for postgres to be ready, then manually run migrations if needed
```

## Production Considerations

### Security Best Practices

1. **Change Default Passwords**
   ```env
   DB_PASSWORD=very_strong_unique_password
   REDIS_PASSWORD=very_strong_unique_password
   JWT_SECRET=long_random_string_with_special_chars
   ```

2. **Environment Variables**
   - Never commit `.env` to version control
   - Use CI/CD secret management in production
   - Rotate secrets regularly

3. **Database User Permissions**
   ```sql
   -- Create a limited user for the API
   CREATE USER api_user WITH PASSWORD 'secure_password';
   GRANT CONNECT ON DATABASE restaurant_db TO api_user;
   GRANT USAGE ON SCHEMA public TO api_user;
   GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO api_user;
   ```

4. **Network Security**
   - Don't expose database/redis ports directly to the internet
   - Use reverse proxy (nginx) in front of API
   - Implement rate limiting
   - Use HTTPS/TLS for all communications

5. **Container Security**
   - API runs as non-root user
   - Use minimal base images (alpine)
   - Regular image updates
   - Scan images for vulnerabilities

### Deployment Examples

#### Docker Swarm
```bash
# Initialize swarm
docker swarm init

# Deploy stack
docker stack deploy -c docker-compose.yml restaurant-api
```

#### Kubernetes
```bash
# Convert docker-compose to k8s manifests using Kompose
kompose convert -f docker-compose.yml -o k8s/

# Deploy to Kubernetes
kubectl apply -f k8s/
```

## Troubleshooting

### Port Already in Use

```bash
# Find and kill process using port
# Windows PowerShell
Get-Process -Id (Get-NetTCPConnection -LocalPort 3000).OwningProcess | Stop-Process

# Linux
lsof -i :3000 | grep LISTEN | awk '{print $2}' | xargs kill -9
```

### Container Won't Start

```bash
# Check logs
docker-compose logs api

# Inspect container
docker-compose exec api sh

# Check health status
docker-compose ps
```

### Database Connection Issues

```bash
# Test connectivity
docker-compose exec api ping postgres

# Check PostgreSQL logs
docker-compose logs postgres

# Verify connection string
docker-compose exec api env | grep DB_
```

### Redis Connection Issues

```bash
# Test connectivity
docker-compose exec api ping redis

# Check Redis logs
docker-compose logs redis

# Test redis-cli
docker-compose exec redis redis-cli -a redis_password INFO
```

## Cleanup

```bash
# Remove stopped containers
docker container prune

# Remove unused images
docker image prune

# Remove unused volumes
docker volume prune

# Complete cleanup (containers, images, networks, volumes)
docker system prune -a --volumes
```

## Performance Tuning

### PostgreSQL Configuration

Add to `docker-compose.yml` postgres service:
```yaml
command: 
  - "postgres"
  - "-c"
  - "max_connections=200"
  - "-c"
  - "shared_buffers=256MB"
```

### Redis Configuration

Modify the redis command in `docker-compose.yml`:
```yaml
command: >
  redis-server
  --appendonly yes
  --requirepass ${REDIS_PASSWORD}
  --maxmemory 512mb
  --maxmemory-policy allkeys-lru
```

## Additional Resources

- [Docker Documentation](https://docs.docker.com/)
- [Docker Compose Documentation](https://docs.docker.com/compose/)
- [PostgreSQL Docker Hub](https://hub.docker.com/_/postgres)
- [Redis Docker Hub](https://hub.docker.com/_/redis)
- [Node.js Docker Best Practices](https://nodejs.org/en/docs/guides/nodejs-docker-webapp/)
