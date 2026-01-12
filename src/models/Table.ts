// Table Model and Interface
// Represents a restaurant table entity

import { IRestaurant } from './Restaurant';

/**
 * Table database record interface
 */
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

/**
 * Table creation/update DTO (Data Transfer Object)
 */
export interface ITableInput {
  restaurant_id: string;
  table_number: number;
  capacity: number;
  location?: string;
  is_available?: boolean;
}

/**
 * Table with restaurant relationship
 */
export interface ITableWithRestaurant extends ITable {
  restaurant?: IRestaurant;
}

/**
 * Table class for data manipulation
 */
export class Table implements ITable {
  id: string;
  restaurant_id: string;
  table_number: number;
  capacity: number;
  location?: string;
  is_available: boolean;
  created_at: Date;
  updated_at: Date;

  constructor(data: ITable) {
    this.id = data.id;
    this.restaurant_id = data.restaurant_id;
    this.table_number = data.table_number;
    this.capacity = data.capacity;
    this.location = data.location;
    this.is_available = data.is_available;
    this.created_at = data.created_at;
    this.updated_at = data.updated_at;
  }

  /**
   * Check if table can accommodate a party
   */
  canAccommodate(partySize: number): boolean {
    return this.is_available && this.capacity >= partySize;
  }

  /**
   * Mark table as available
   */
  setAvailable(available: boolean): void {
    this.is_available = available;
    this.updated_at = new Date();
  }

  /**
   * Get remaining capacity after accommodation
   */
  getRemainingCapacity(partySize: number): number {
    return this.capacity - partySize;
  }

  /**
   * Validate table data
   */
  validate(): { isValid: boolean; errors: string[] } {
    const errors: string[] = [];

    if (!this.restaurant_id) {
      errors.push('Restaurant ID is required');
    }

    if (this.table_number <= 0) {
      errors.push('Table number must be greater than 0');
    }

    if (this.capacity <= 0) {
      errors.push('Table capacity must be greater than 0');
    }

    return {
      isValid: errors.length === 0,
      errors,
    };
  }
}

export default Table;
