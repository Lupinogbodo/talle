/**
 * Logger Service
 * Centralized logging for the application
 * Uses console in development, can be extended for production logging services
 */

export interface LogContext {
  [key: string]: any;
}

export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

/**
 * Logger Service - Singleton
 * Provides consistent logging across the application
 */
export class Logger {
  private static instance: Logger;
  private isDevelopment: boolean;

  private constructor() {
    this.isDevelopment = process.env.NODE_ENV !== 'production';
  }

  /**
   * Get or create singleton instance
   */
  static getInstance(): Logger {
    if (!Logger.instance) {
      Logger.instance = new Logger();
    }
    return Logger.instance;
  }

  /**
   * Log debug message (static)
   */
  static debug(message: string, context?: LogContext): void {
    Logger.getInstance().debugInstance(message, context);
  }

  /**
   * Log info message (static)
   */
  static info(message: string, context?: LogContext): void {
    Logger.getInstance().infoInstance(message, context);
  }

  /**
   * Log warning message (static)
   */
  static warn(message: string, context?: LogContext): void {
    Logger.getInstance().warnInstance(message, context);
  }

  /**
   * Log error message (static)
   */
  static error(message: string, context?: LogContext): void {
    Logger.getInstance().errorInstance(message, context);
  }

  /**
   * Log debug message (instance)
   */
  debugInstance(message: string, context?: LogContext): void {
    if (!this.isDevelopment) return; // Don't log debug in production

    this.log('debug', message, context);
  }

  /**
   * Log info message (instance)
   */
  infoInstance(message: string, context?: LogContext): void {
    this.log('info', message, context);
  }

  /**
   * Log warning message (instance)
   */
  warnInstance(message: string, context?: LogContext): void {
    this.log('warn', message, context);
  }

  /**
   * Log error message (instance)
   */
  errorInstance(message: string, context?: LogContext): void {
    this.log('error', message, context);
  }

  /**
   * Internal logging method
   */
  private log(level: LogLevel, message: string, context?: LogContext): void {
    const timestamp = new Date().toISOString();
    const levelUpper = level.toUpperCase();
    const prefix = `[${timestamp}] [${levelUpper}]`;

    if (this.isDevelopment) {
      // Development: Pretty print with colors
      const color = this.getColorCode(level);
      const reset = '\x1b[0m';

      console.log(
        `${color}${prefix}${reset} ${message}`,
        context ? '\n' + JSON.stringify(context, null, 2) : ''
      );
    } else {
      // Production: Structured JSON logging
      const logEntry = {
        timestamp,
        level,
        message,
        ...(context && { context }),
      };

      console.log(JSON.stringify(logEntry));
    }
  }

  /**
   * Get ANSI color code for log level
   */
  private getColorCode(level: LogLevel): string {
    const colors: Record<LogLevel, string> = {
      debug: '\x1b[36m', // Cyan
      info: '\x1b[32m',  // Green
      warn: '\x1b[33m',  // Yellow
      error: '\x1b[31m', // Red
    };
    return colors[level];
  }
}

export default Logger.getInstance();
