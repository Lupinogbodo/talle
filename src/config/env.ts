// Database configuration from environment variables
// Centralizes all database configuration

export interface AppConfig {
  server: {
    port: number;
    nodeEnv: 'development' | 'production' | 'test';
  };
  database: {
    host: string;
    port: number;
    name: string;
    user: string;
    password: string;
    max: number;
    idleTimeoutMillis: number;
    connectionTimeoutMillis: number;
  };
  api: {
    prefix: string;
    jwtSecret: string;
    jwtExpiration: string;
  };
}

/**
 * Load and validate configuration from environment variables
 */
export function loadConfig(): AppConfig {
  const config: AppConfig = {
    server: {
      port: parseInt(process.env.PORT || '3000', 10),
      nodeEnv: (process.env.NODE_ENV || 'development') as 'development' | 'production' | 'test',
    },
    database: {
      host: process.env.DB_HOST || 'localhost',
      port: parseInt(process.env.DB_PORT || '5432', 10),
      name: process.env.DB_NAME || 'restaurant_db',
      user: process.env.DB_USER || 'postgres',
      password: process.env.DB_PASSWORD || '',
      max: parseInt(process.env.DB_POOL_MAX || '20', 10),
      idleTimeoutMillis: parseInt(process.env.DB_IDLE_TIMEOUT || '30000', 10),
      connectionTimeoutMillis: parseInt(process.env.DB_CONNECTION_TIMEOUT || '2000', 10),
    },
    api: {
      prefix: process.env.API_PREFIX || '/api/v1',
      jwtSecret: process.env.JWT_SECRET || 'your_secret_key',
      jwtExpiration: process.env.JWT_EXPIRATION || '24h',
    },
  };

  validateConfig(config);
  return config;
}

/**
 * Validate required configuration values
 */
function validateConfig(config: AppConfig): void {
  const errors: string[] = [];

  // Validate database config
  if (!config.database.host) {
    errors.push('DB_HOST is required');
  }
  if (!config.database.name) {
    errors.push('DB_NAME is required');
  }
  if (!config.database.user) {
    errors.push('DB_USER is required');
  }

  // Validate API config
  if (!config.api.jwtSecret || config.api.jwtSecret === 'your_secret_key') {
    errors.push('JWT_SECRET must be set to a secure value');
  }

  if (errors.length > 0) {
    console.error('Configuration validation errors:');
    errors.forEach((error) => console.error(`  - ${error}`));
    
    // In production, throw error. In development/test, just warn
    if (config.server.nodeEnv === 'production') {
      throw new Error('Invalid configuration');
    }
  }
}

/**
 * Get database connection string
 */
export function getDatabaseConnectionString(config: AppConfig): string {
  const { host, port, name, user, password } = config.database;
  return `postgresql://${user}:${password}@${host}:${port}/${name}`;
}

/**
 * Create a singleton config instance
 */
let configInstance: AppConfig | null = null;

export function getConfig(): AppConfig {
  if (!configInstance) {
    configInstance = loadConfig();
  }
  return configInstance;
}

export default getConfig();
