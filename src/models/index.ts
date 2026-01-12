// Database Models Index
// Central export point for all database models

export {
  Restaurant,
  type IRestaurant,
  type IRestaurantInput,
  type IRestaurantWithTables,
} from './Restaurant';

export {
  Table,
  type ITable,
  type ITableInput,
  type ITableWithRestaurant,
} from './Table';

export {
  Reservation,
  ReservationStatus,
  type IReservation,
  type IReservationInput,
  type IReservationWithRelationships,
} from './Reservation';
