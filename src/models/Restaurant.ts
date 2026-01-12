// Restaurant Model and Interface
// Represents a restaurant entity with all related properties

/**
 * Restaurant database record interface
 */
export interface IRestaurant {
  id: string;
  name: string;
  address?: string;
  city?: string;
  phone?: string;
  email?: string;
  opening_time: string; // TIME format HH:MM:SS
  closing_time: string; // TIME format HH:MM:SS
  total_tables: number;
  capacity: number;
  created_at: Date;
  updated_at: Date;
}

/**
 * Restaurant creation/update DTO (Data Transfer Object)
 */
export interface IRestaurantInput {
  name: string;
  address?: string;
  city?: string;
  phone?: string;
  email?: string;
  opening_time: string;
  closing_time: string;
  total_tables: number;
  capacity: number;
}

/**
 * Restaurant with tables (joined data)
 */
export interface IRestaurantWithTables extends IRestaurant {
  tables?: ITable[];
}

/**
 * Restaurant class for data manipulation
 */
export class Restaurant implements IRestaurant {
  id: string;
  name: string;
  address?: string;
  city?: string;
  phone?: string;
  email?: string;
  opening_time: string;
  closing_time: string;
  total_tables: number;
  capacity: number;
  created_at: Date;
  updated_at: Date;

  constructor(data: IRestaurant) {
    this.id = data.id;
    this.name = data.name;
    this.address = data.address;
    this.city = data.city;
    this.phone = data.phone;
    this.email = data.email;
    this.opening_time = data.opening_time;
    this.closing_time = data.closing_time;
    this.total_tables = data.total_tables;
    this.capacity = data.capacity;
    this.created_at = data.created_at;
    this.updated_at = data.updated_at;
  }

  /**
   * Check if restaurant is currently open
   */
  isOpenNow(): boolean {
    const now = new Date();
    const currentTime = now.toTimeString().slice(0, 8); // HH:MM:SS format
    return currentTime >= this.opening_time && currentTime <= this.closing_time;
  }

  /**
   * Validate restaurant data
   */
  validate(): { isValid: boolean; errors: string[] } {
    const errors: string[] = [];

    if (!this.name || this.name.trim().length === 0) {
      errors.push('Restaurant name is required');
    }

    if (this.total_tables <= 0) {
      errors.push('Total tables must be greater than 0');
    }

    if (this.capacity <= 0) {
      errors.push('Capacity must be greater than 0');
    }

    if (this.opening_time >= this.closing_time) {
      errors.push('Opening time must be before closing time');
    }

    // Email validation regex
    const emailRegex = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}$/;
    if (this.email && !emailRegex.test(this.email)) {
      errors.push('Invalid email format');
    }

    return {
      isValid: errors.length === 0,
      errors,
    };
  }
}

// Type alias for backward compatibility
export interface ITable {
  id: string;
  restaurant_id: string;
  table_number: number;
  capacity: number;
  location?: string;
  is_available: boolean;
  created_at: Date;
  updated_at: Date;
}

export default Restaurant;
