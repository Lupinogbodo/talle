// Reservation Model and Interface
// Represents a reservation entity with relationships to restaurant and table

import { IRestaurant } from './Restaurant';
import { ITable } from './Table';

/**
 * Reservation status enum
 */
export enum ReservationStatus {
  PENDING = 'pending',
  CONFIRMED = 'confirmed',
  CHECKED_IN = 'checked_in',
  COMPLETED = 'completed',
  CANCELLED = 'cancelled',
  NO_SHOW = 'no_show',
}

/**
 * Reservation database record interface
 */
export interface IReservation {
  id: string;
  restaurant_id: string;
  table_id?: string;
  customer_name: string;
  customer_email?: string;
  phone: string;
  party_size: number;
  reservation_date: string; // DATE format YYYY-MM-DD
  start_time: string; // TIME format HH:MM:SS
  end_time: string; // TIME format HH:MM:SS
  duration_minutes?: number;
  special_requests?: string;
  status: ReservationStatus;
  created_at: Date;
  updated_at: Date;
}

/**
 * Reservation creation/update DTO (Data Transfer Object)
 */
export interface IReservationInput {
  restaurant_id: string;
  table_id?: string;
  customer_name: string;
  customer_email?: string;
  phone: string;
  party_size: number;
  reservation_date: string;
  start_time: string;
  end_time: string;
  duration_minutes?: number;
  special_requests?: string;
  status?: ReservationStatus;
}

/**
 * Reservation with relationships
 */
export interface IReservationWithRelationships extends IReservation {
  restaurant?: IRestaurant;
  table?: ITable;
}

/**
 * Reservation class for data manipulation
 */
export class Reservation implements IReservation {
  id: string;
  restaurant_id: string;
  table_id?: string;
  customer_name: string;
  customer_email?: string;
  phone: string;
  party_size: number;
  reservation_date: string;
  start_time: string;
  end_time: string;
  duration_minutes?: number;
  special_requests?: string;
  status: ReservationStatus;
  created_at: Date;
  updated_at: Date;

  constructor(data: IReservation) {
    this.id = data.id;
    this.restaurant_id = data.restaurant_id;
    this.table_id = data.table_id;
    this.customer_name = data.customer_name;
    this.customer_email = data.customer_email;
    this.phone = data.phone;
    this.party_size = data.party_size;
    this.reservation_date = data.reservation_date;
    this.start_time = data.start_time;
    this.end_time = data.end_time;
    this.duration_minutes = data.duration_minutes;
    this.special_requests = data.special_requests;
    this.status = data.status;
    this.created_at = data.created_at;
    this.updated_at = data.updated_at;
  }

  /**
   * Calculate duration in minutes if not provided
   */
  calculateDuration(): number {
    if (this.duration_minutes) {
      return this.duration_minutes;
    }

    const [startHour, startMin] = this.start_time.split(':').map(Number);
    const [endHour, endMin] = this.end_time.split(':').map(Number);

    const startDate = new Date(2000, 0, 1, startHour, startMin);
    const endDate = new Date(2000, 0, 1, endHour, endMin);

    return Math.round((endDate.getTime() - startDate.getTime()) / 60000);
  }

  /**
   * Check if reservation is upcoming
   */
  isUpcoming(): boolean {
    const now = new Date();
    const reservationDateTime = new Date(
      this.reservation_date + ' ' + this.start_time
    );
    return reservationDateTime > now;
  }

  /**
   * Check if reservation is in progress
   */
  isInProgress(): boolean {
    const now = new Date();
    const startDateTime = new Date(
      this.reservation_date + ' ' + this.start_time
    );
    const endDateTime = new Date(
      this.reservation_date + ' ' + this.end_time
    );
    return now >= startDateTime && now <= endDateTime;
  }

  /**
   * Check if reservation has passed
   */
  hasPassed(): boolean {
    const now = new Date();
    const endDateTime = new Date(
      this.reservation_date + ' ' + this.end_time
    );
    return now > endDateTime;
  }

  /**
   * Check if reservation can be cancelled
   */
  canBeCancelled(): boolean {
    return (
      this.status !== ReservationStatus.COMPLETED &&
      this.status !== ReservationStatus.CANCELLED &&
      this.isUpcoming()
    );
  }

  /**
   * Check if reservation can be checked in
   */
  canBeCheckedIn(): boolean {
    return (
      this.status === ReservationStatus.CONFIRMED && this.isUpcoming()
    );
  }

  /**
   * Check for time conflicts with another reservation
   */
  conflictsWith(other: IReservation): boolean {
    if (this.reservation_date !== other.reservation_date) {
      return false;
    }

    const thisStart = this.start_time;
    const thisEnd = this.end_time;
    const otherStart = other.start_time;
    const otherEnd = other.end_time;

    // No conflict if one ends before or when the other starts
    return !(thisEnd <= otherStart || thisStart >= otherEnd);
  }

  /**
   * Validate reservation data
   */
  validate(): { isValid: boolean; errors: string[] } {
    const errors: string[] = [];

    if (!this.customer_name || this.customer_name.trim().length === 0) {
      errors.push('Customer name is required');
    }

    if (!this.phone || this.phone.trim().length === 0) {
      errors.push('Phone number is required');
    }

    if (this.party_size <= 0) {
      errors.push('Party size must be greater than 0');
    }

    if (!this.reservation_date) {
      errors.push('Reservation date is required');
    }

    if (!this.start_time) {
      errors.push('Start time is required');
    }

    if (!this.end_time) {
      errors.push('End time is required');
    }

    if (this.start_time >= this.end_time) {
      errors.push('Start time must be before end time');
    }

    // Validate reservation date is in the future
    const resDate = new Date(this.reservation_date);
    const today = new Date();
    if (resDate < today) {
      errors.push('Reservation date must be in the future');
    }

    // Email validation regex
    if (this.customer_email) {
      const emailRegex = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}$/;
      if (!emailRegex.test(this.customer_email)) {
        errors.push('Invalid email format');
      }
    }

    return {
      isValid: errors.length === 0,
      errors,
    };
  }
}

export default Reservation;
