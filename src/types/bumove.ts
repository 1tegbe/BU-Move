export type RideType = 'shared' | 'private';
export type PaymentMethod = 'Cash' | 'Campus Wallet';
export type RideStatus =
  | 'matching'
  | 'en_route'
  | 'arrived'
  | 'in_progress'
  | 'completed'
  | 'cancelled';

export type DriverStatus = 'online' | 'busy' | 'offline';

export interface CampusLocation {
  id: string;
  name: string;
  shortName: string;
  subtitle: string;
  zone: string;
  lat: number;
  lng: number;
  placeId?: string;
  distanceFromMandelaKm: number;
  etaMinutesFromMandela: number;
}

export interface Driver {
  id: string;
  email?: string;
  name: string;
  phone: string;
  rating: number;
  totalTrips: number;
  vehicleModel: string;
  vehicleColor: string;
  plateNumber: string;
  status: DriverStatus;
  verified: boolean;
  lat: number;
  lng: number;
}

export interface SavedPlace {
  id: string;
  label: string;
  locationId: string;
  locationName: string;
  subtitle: string;
  icon: 'home' | 'book' | 'pin';
}

export interface TrustedContact {
  id: string;
  name: string;
  phone: string;
  relationship: string;
}

export interface StudentProfile {
  name: string;
  email: string;
  phone: string;
  hall: string;
  verified: boolean;
  preferredPayment: PaymentMethod;
  savedPlaces: SavedPlace[];
  trustedContacts: TrustedContact[];
}

export interface Ride {
  id: string;
  receiptCode: string;
  studentName: string;
  studentEmail: string;
  pickupId: string;
  pickupName: string;
  pickupLat: number;
  pickupLng: number;
  dropoffId: string;
  dropoffName: string;
  dropoffLat: number;
  dropoffLng: number;
  rideType: RideType;
  fareNaira: number;
  paymentMethod: PaymentMethod;
  driverNote: string;
  pickupCode: string;
  status: RideStatus;
  driverId: string | null;
  distanceKm: number;
  estimatedMinutes: number;
  etaSecondsRemaining: number;
  tripSecondsRemaining: number;
  createdAt: string;
  completedAt: string | null;
  rating: number | null;
  feedbackTags: string[];
}

export interface SupportTicket {
  id: string;
  studentName: string;
  tripCode: string;
  category: string;
  message: string;
  status: 'open' | 'resolved';
  createdAt: string;
}

export interface FareConfig {
  sharedFare: number;
  privateFare: number;
}

export interface AppStatePayload {
  locations: CampusLocation[];
  drivers: Driver[];
  rides: Ride[];
  profile: StudentProfile;
  tickets: SupportTicket[];
  fares: FareConfig;
  campusSyncedFromGoogle: boolean;
  serverTime: string;
}
