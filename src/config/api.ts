import { Platform } from 'react-native';
import Constants from 'expo-constants';
import type { AppStatePayload, CampusLocation } from '../types/bumove';

const expoHost = Constants.expoConfig?.hostUri?.split(':')[0];
const configuredApiUrl = process.env.EXPO_PUBLIC_API_BASE_URL?.trim();
const defaultApiUrl = expoHost
  ? `http://${expoHost}:3000`
  : Platform.OS === 'android'
    ? 'http://10.0.2.2:3000'
    : 'http://localhost:3000';

export const API_BASE_URL = (configuredApiUrl || defaultApiUrl).replace(/\/$/, '');

export async function fetchWithTimeout(
  url: RequestInfo | URL,
  options: RequestInit = {},
  timeoutMs = 12000,
  serviceName = 'BU Move backend',
): Promise<Response> {
  const controller = new AbortController();
  const abortFromCaller = () => controller.abort(options.signal?.reason);
  if (options.signal?.aborted) abortFromCaller();
  else options.signal?.addEventListener('abort', abortFromCaller, { once: true });
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      throw new Error(`${serviceName} did not respond within ${timeoutMs / 1000} seconds.`);
    }
    if (error instanceof TypeError) {
      throw new Error(`Cannot reach ${serviceName}. Check the backend is running and this device can reach its configured address.`);
    }
    throw error;
  } finally {
    clearTimeout(timeout);
    options.signal?.removeEventListener('abort', abortFromCaller);
  }
}

export const BABCOCK_CENTER = {
  latitude: 6.894,
  longitude: 3.7187,
  latitudeDelta: 0.0085,
  longitudeDelta: 0.0085,
};

export function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function calculateTripMetrics(a: CampusLocation, b: CampusLocation): { km: number; min: number } {
  if (a.id === b.id) return { km: 0.4, min: 2 };
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  const straightKm = 2 * 6371 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
  const km = Number(Math.max(0.4, straightKm * 1.25).toFixed(1));
  const min = Math.max(2, Math.round(km * 3.5));
  return { km, min };
}

export const INITIAL_CAMPUS_LOCATIONS: CampusLocation[] = [
  {
    id: 'mandela-hall',
    name: 'Nelson Mandela Hall',
    shortName: 'Mandela Hall',
    subtitle: 'Male hostel · Babcock University',
    zone: 'Residential',
    lat: 6.8924,
    lng: 3.7176,
    distanceFromMandelaKm: 0,
    etaMinutesFromMandela: 0,
  },
  {
    id: 'university-library',
    name: 'Babcock University Library',
    shortName: 'Library',
    subtitle: 'Laz Otti Memorial Library · Academic zone',
    zone: 'Academic',
    lat: 6.8951,
    lng: 3.7204,
    distanceFromMandelaKm: 0.5,
    etaMinutesFromMandela: 3,
  },
  {
    id: 'school-of-computing',
    name: 'School of Computing & Engineering',
    shortName: 'Computing',
    subtitle: 'Academic zone · Babcock University',
    zone: 'Academic',
    lat: 6.8944,
    lng: 3.7171,
    distanceFromMandelaKm: 0.4,
    etaMinutesFromMandela: 2,
  },
  {
    id: 'cafeteria',
    name: 'Babcock University Cafeteria',
    shortName: 'Cafeteria',
    subtitle: 'Main dining court · Central road',
    zone: 'Campus Life',
    lat: 6.8929,
    lng: 3.7199,
    distanceFromMandelaKm: 0.4,
    etaMinutesFromMandela: 2,
  },
  {
    id: 'bethel-hall',
    name: 'Bethel Amber Hall',
    shortName: 'Bethel Hall',
    subtitle: 'Hostel zone · Babcock University',
    zone: 'Residential',
    lat: 6.8915,
    lng: 3.7186,
    distanceFromMandelaKm: 0.3,
    etaMinutesFromMandela: 2,
  },
  {
    id: 'queen-esther-hall',
    name: 'Queen Esther Hall',
    shortName: 'Queen Esther',
    subtitle: 'Female hostel · Babcock University',
    zone: 'Residential',
    lat: 6.8936,
    lng: 3.7163,
    distanceFromMandelaKm: 0.4,
    etaMinutesFromMandela: 2,
  },
  {
    id: 'law-library',
    name: 'School of Law & Security Studies',
    shortName: 'Law & Security',
    subtitle: 'Law Library · Babcock University',
    zone: 'Academic',
    lat: 6.8962,
    lng: 3.7182,
    distanceFromMandelaKm: 0.6,
    etaMinutesFromMandela: 3,
  },
  {
    id: 'buth-hospital',
    name: 'Babcock University Teaching Hospital',
    shortName: 'BUTH',
    subtitle: 'Medical campus · Ilishan-Remo',
    zone: 'Medical',
    lat: 6.8918,
    lng: 3.7224,
    distanceFromMandelaKm: 0.8,
    etaMinutesFromMandela: 4,
  },
  {
    id: 'sports-complex',
    name: 'Babcock Sports Complex',
    shortName: 'Stadium',
    subtitle: 'University stadium & pavilion',
    zone: 'Campus Life',
    lat: 6.8968,
    lng: 3.7212,
    distanceFromMandelaKm: 0.9,
    etaMinutesFromMandela: 4,
  },
  {
    id: 'main-gate',
    name: 'Babcock University Main Gate',
    shortName: 'Main Gate',
    subtitle: 'Ilishan-Remo campus entrance',
    zone: 'Perimeter',
    lat: 6.8899,
    lng: 3.7189,
    distanceFromMandelaKm: 0.7,
    etaMinutesFromMandela: 3,
  },
];

export const FALLBACK_STATE: AppStatePayload = {
  campusSyncedFromGoogle: false,
  serverTime: new Date().toISOString(),
  fares: { sharedFare: 300, privateFare: 800 },
  locations: INITIAL_CAMPUS_LOCATIONS,
  drivers: [
    {
      id: 'drv-samuel',
      name: 'Samuel Adebayo',
      phone: '+234 803 412 8891',
      rating: 4.9,
      totalTrips: 418,
      vehicleModel: 'Keke Shared',
      vehicleColor: 'Black / gray',
      plateNumber: 'BU K-024',
      status: 'online',
      verified: true,
      lat: 6.8938,
      lng: 3.7188,
    },
    {
      id: 'drv-chinedu',
      name: 'Chinedu Okafor',
      phone: '+234 806 219 4402',
      rating: 4.8,
      totalTrips: 312,
      vehicleModel: 'Keke Private',
      vehicleColor: 'Black / charcoal',
      plateNumber: 'BU K-019',
      status: 'online',
      verified: true,
      lat: 6.8947,
      lng: 3.7181,
    },
    {
      id: 'drv-funke',
      name: 'Funke Adeyemi',
      phone: '+234 809 731 1105',
      rating: 5.0,
      totalTrips: 274,
      vehicleModel: 'Keke Shared',
      vehicleColor: 'Black / silver',
      plateNumber: 'BU K-031',
      status: 'online',
      verified: true,
      lat: 6.8931,
      lng: 3.7197,
    },
  ],
  rides: [
    {
      id: 'ride-10482',
      receiptCode: 'BU-10482',
      studentName: 'Tobi',
      studentEmail: 'tobi@student.babcock.edu.ng',
      pickupId: 'mandela-hall',
      pickupName: 'Nelson Mandela Hall',
      pickupLat: 6.8924,
      pickupLng: 3.7176,
      dropoffId: 'university-library',
      dropoffName: 'Babcock University Library',
      dropoffLat: 6.8951,
      dropoffLng: 3.7204,
      rideType: 'shared',
      fareNaira: 300,
      paymentMethod: 'Cash',
      driverNote: '',
      pickupCode: '4826',
      status: 'completed',
      driverId: 'drv-samuel',
      distanceKm: 1.8,
      estimatedMinutes: 6,
      etaSecondsRemaining: 0,
      tripSecondsRemaining: 0,
      createdAt: '2026-11-05T09:48:00.000Z',
      completedAt: '2026-11-05T09:54:00.000Z',
      rating: 5,
      feedbackTags: ['Safe ride', 'On time'],
    },
  ],
  profile: {
    name: 'Tobi',
    email: 'tobi@student.babcock.edu.ng',
    phone: '',
    hall: 'Nelson Mandela Hall',
    verified: true,
    preferredPayment: 'Cash',
    savedPlaces: [
      {
        id: 'sp-hall',
        label: 'My hall',
        locationId: 'mandela-hall',
        locationName: 'Nelson Mandela Hall',
        subtitle: 'Main entrance',
        icon: 'home',
      },
      {
        id: 'sp-library',
        label: 'Library',
        locationId: 'university-library',
        locationName: 'Babcock University Library',
        subtitle: 'Main entrance',
        icon: 'book',
      },
    ],
    trustedContacts: [
      {
        id: 'tc-1',
        name: 'Damilola Ogunleye',
        phone: '+234 812 554 9021',
        relationship: 'Roommate',
      },
    ],
  },
  tickets: [
    {
      id: 'tkt-1',
      studentName: 'Chisom Eze',
      tripCode: 'BU-10482',
      category: 'Lost item check',
      message: 'Left a calculator pouch inside Keke BU K-031 after dropping at Computing.',
      status: 'open',
      createdAt: new Date().toISOString(),
    },
  ],
};
