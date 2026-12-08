import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  API_BASE_URL,
  calculateTripMetrics,
  FALLBACK_STATE,
  fetchWithTimeout,
} from "../config/api";
import type {
  AppStatePayload,
  CampusLocation,
  Driver,
  FareConfig,
  PaymentMethod,
  Ride,
  RideStatus,
  RideType,
  StudentProfile,
  SupportTicket,
} from "../types/bumove";

export type AccountRole = "student" | "driver" | "admin";

export interface AuthIdentity {
  userId: string;
  email: string;
  fullName: string;
  phone: string;
  role: AccountRole;
  driverId: string | null;
}

export interface SignInInput {
  email: string;
  fullName: string;
  expectedRole: AccountRole;
  phone: string;
  plateNumber: string;
}

export type SignInResult =
  | "signed_in"
  | "application_submitted"
  | "pending_approval";

export interface CreateRideInput {
  pickupId: string;
  dropoffId: string;
  dropoffPlace?: CampusLocation;
  rideType: RideType;
  paymentMethod: PaymentMethod;
  driverNote: string;
}

interface BuMoveContextValue {
  state: AppStatePayload;
  backendConnected: boolean;
  backendError: string;
  authReady: boolean;
  accountReady: boolean;
  identity: AuthIdentity | null;
  authError: string;
  clearAuthError: () => void;
  hasActiveSession: boolean;
  activeRideId: string | null;
  setActiveRideId: (id: string | null) => void;
  pickupId: string;
  setPickupId: (id: string) => void;
  dropoffId: string;
  setDropoffId: (id: string) => void;
  refreshState: () => Promise<void>;
  signIn: (input: SignInInput) => Promise<SignInResult>;
  signOut: () => Promise<void>;
  saveGpsLocation: (
    lat: number,
    lng: number,
    label?: string,
  ) => Promise<CampusLocation>;
  updateStudentProfile: (patch: Partial<StudentProfile>) => Promise<void>;
  createRide: (input: CreateRideInput) => Promise<Ride>;
  cancelRide: (rideId: string) => Promise<void>;
  rateRide: (
    rideId: string,
    rating: number,
    feedbackTags: string[],
  ) => Promise<void>;
  submitTicket: (input: {
    category: string;
    tripCode: string;
    message: string;
  }) => Promise<void>;
  assignDriverToRide: (rideId: string, driverId: string) => Promise<void>;
  updateRideStatus: (
    rideId: string,
    status: RideStatus,
    pickupCodeInput?: string,
  ) => Promise<{ ok: boolean; error?: string }>;
  addDriver: (input: {
    name: string;
    email: string;
    plateNumber: string;
    phone: string;
    vehicleModel: string;
  }) => Promise<void>;
  updateDriver: (driverId: string, patch: Partial<Driver>) => Promise<void>;
  updateFares: (fares: FareConfig) => Promise<void>;
  addLocation: (input: { name: string; subtitle: string }) => Promise<void>;
  updateTicketStatus: (
    ticketId: string,
    status: "open" | "resolved",
  ) => Promise<void>;
  syncCampusPlaces: () => Promise<void>;
}

const IDENTITY_STORAGE_KEY = "bu-move-local-identity-v1";
const BuMoveContext = createContext<BuMoveContextValue | null>(null);

async function requestJson<T>(
  path: string,
  options?: RequestInit,
): Promise<T> {
  const headers = new Headers(options?.headers);
  if (!headers.has("Content-Type") && options?.body) {
    headers.set("Content-Type", "application/json");
  }
  const response = await fetchWithTimeout(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(body.error || `Request failed (${response.status}).`);
  }
  return body as T;
}

function toFrontendStatus(dbStatus: string): RideStatus {
  if (dbStatus === "requested") return "matching";
  if (dbStatus === "accepted") return "en_route";
  if (
    dbStatus === "arrived" ||
    dbStatus === "in_progress" ||
    dbStatus === "completed" ||
    dbStatus === "cancelled"
  ) {
    return dbStatus;
  }
  return "cancelled";
}

function toBackendStatus(frontendStatus: RideStatus): string {
  if (frontendStatus === "matching") return "requested";
  if (frontendStatus === "en_route") return "accepted";
  return frontendStatus;
}

function mapStop(raw: any): CampusLocation {
  const name = String(raw.name || "Campus Stop");
  const typeLabel = String(raw.type || "campus").replace(/_/g, " ");
  return {
    id: String(raw.locationId ?? raw.id),
    name,
    shortName: name.split(/\s+/).slice(0, 2).join(" "),
    subtitle: `${typeLabel.charAt(0).toUpperCase() + typeLabel.slice(1)} · Babcock University`,
    zone: typeLabel,
    lat: Number(raw.latitude ?? 6.894),
    lng: Number(raw.longitude ?? 3.7187),
    distanceFromMandelaKm: 0.5,
    etaMinutesFromMandela: 2,
  };
}

function mapDriver(raw: any): Driver {
  return {
    id: String(raw.userId ?? raw.id),
    email: raw.email || undefined,
    name: String(raw.name || "Driver"),
    phone: String(raw.phone || ""),
    rating:
      raw.rating !== null && raw.rating !== undefined ? Number(raw.rating) : 5,
    totalTrips: Number(raw.totalTrips || 0),
    vehicleModel: "Bajaj RE Keke",
    vehicleColor: String(raw.vehicleColor || "Yellow"),
    plateNumber: String(raw.plateNumber || ""),
    status: raw.status || "offline",
    verified: Boolean(raw.verified),
    lat: raw.lat !== null && raw.lat !== undefined ? Number(raw.lat) : 6.8938,
    lng: raw.lng !== null && raw.lng !== undefined ? Number(raw.lng) : 3.7188,
  };
}

function mapRide(raw: any): Ride {
  const status = toFrontendStatus(String(raw.status || "requested"));
  const pickupLoc: CampusLocation = {
    id: String(raw.pickupLocationId || ""),
    name: String(raw.pickupName || "Pickup"),
    shortName: String(raw.pickupName || "Pickup"),
    subtitle: "",
    zone: "",
    lat: Number(raw.pickupLat || 6.8924),
    lng: Number(raw.pickupLng || 3.7176),
    distanceFromMandelaKm: 0,
    etaMinutesFromMandela: 0,
  };
  const dropoffLoc: CampusLocation = {
    id: String(raw.dropoffLocationId || ""),
    name: String(raw.dropoffName || "Dropoff"),
    shortName: String(raw.dropoffName || "Dropoff"),
    subtitle: "",
    zone: "",
    lat: Number(raw.dropoffLat || 6.8951),
    lng: Number(raw.dropoffLng || 3.7204),
    distanceFromMandelaKm: 0,
    etaMinutesFromMandela: 0,
  };
  const metrics = calculateTripMetrics(pickupLoc, dropoffLoc);

  return {
    id: String(raw.rideId ?? raw.id),
    receiptCode: String(raw.receiptCode || `BUM-${raw.rideId}`),
    studentName: String(raw.studentName || "Student"),
    studentEmail: String(raw.studentEmail || ""),
    pickupId: pickupLoc.id,
    pickupName: pickupLoc.name,
    pickupLat: pickupLoc.lat,
    pickupLng: pickupLoc.lng,
    dropoffId: dropoffLoc.id,
    dropoffName: dropoffLoc.name,
    dropoffLat: dropoffLoc.lat,
    dropoffLng: dropoffLoc.lng,
    rideType: Number(raw.passengers || 1) >= 3 ? "private" : "shared",
    fareNaira: Number(raw.finalFare ?? raw.estimatedFare ?? 100),
    paymentMethod:
      String(raw.paymentMethod || "").toLowerCase() === "wallet"
        ? "Campus Wallet"
        : "Cash",
    driverNote: String(raw.pickupNote || ""),
    pickupCode: String(raw.rideId ?? "0000").slice(-4).padStart(4, "0"),
    status,
    driverId: raw.driverId ? String(raw.driverId) : null,
    distanceKm: metrics.km,
    estimatedMinutes: metrics.min,
    etaSecondsRemaining: status === "en_route" ? 120 : 0,
    tripSecondsRemaining: status === "in_progress" ? metrics.min * 60 : 0,
    createdAt: String(raw.requestedAt || new Date().toISOString()),
    completedAt: raw.completedAt || null,
    rating:
      raw.rating !== null && raw.rating !== undefined
        ? Number(raw.rating)
        : null,
    feedbackTags: [],
  };
}

function mapProfile(
  raw: any,
  prevProfile: StudentProfile,
): StudentProfile {
  if (!raw) return prevProfile;
  return {
    ...prevProfile,
    name: String(raw.fullName || raw.email?.split("@")[0] || prevProfile.name),
    email: String(raw.email || prevProfile.email),
    phone: String(raw.phone || prevProfile.phone),
    hall: String(raw.hostelName || prevProfile.hall),
    verified: Boolean(raw.verified),
  };
}

function mapTicket(raw: any): SupportTicket {
  return {
    id: String(raw.complaintId ?? raw.id),
    studentName: String(raw.reporterName || "Student"),
    tripCode: raw.rideId ? `BUM-${String(raw.rideId).padStart(5, "0")}` : "General",
    category: String(raw.category || "other").replace(/_/g, " "),
    message: String(raw.description || ""),
    status: raw.status === "resolved" || raw.status === "dismissed" ? "resolved" : "open",
    createdAt: String(raw.createdAt || new Date().toISOString()),
  };
}

export function BuMoveProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AppStatePayload>(FALLBACK_STATE);
  const [backendConnected, setBackendConnected] = useState(false);
  const [backendError, setBackendError] = useState("");
  const [authReady, setAuthReady] = useState(false);
  const [accountReady, setAccountReady] = useState(false);
  const [identity, setIdentity] = useState<AuthIdentity | null>(null);
  const [authError, setAuthError] = useState("");
  const [activeRideId, setActiveRideId] = useState<string | null>(null);
  const [pickupId, setPickupId] = useState(FALLBACK_STATE.locations[0].id);
  const [dropoffId, setDropoffId] = useState(FALLBACK_STATE.locations[1].id);

  const fetchStateForIdentity = useCallback(async (activeIdentity: AuthIdentity) => {
    const query =
      activeIdentity.role === "admin"
        ? `role=admin&adminEmail=${encodeURIComponent(activeIdentity.email)}`
        : `role=${activeIdentity.role}&id=${encodeURIComponent(
            activeIdentity.role === "driver"
              ? activeIdentity.driverId || activeIdentity.userId
              : activeIdentity.userId,
          )}`;

    const raw = await requestJson<any>(`/api/state?${query}`);
    const stops =
      Array.isArray(raw.stops) && raw.stops.length > 0
        ? raw.stops.map(mapStop)
        : FALLBACK_STATE.locations;

    setState((prev) => ({
      locations: stops,
      drivers: Array.isArray(raw.drivers) ? raw.drivers.map(mapDriver) : [],
      rides: Array.isArray(raw.rides) ? raw.rides.map(mapRide) : [],
      profile: mapProfile(raw.profile, prev.profile),
      tickets: Array.isArray(raw.tickets) ? raw.tickets.map(mapTicket) : [],
      fares: raw.fares || FALLBACK_STATE.fares,
      campusSyncedFromGoogle: false,
      serverTime: String(raw.serverTime || new Date().toISOString()),
    }));
    setBackendConnected(true);
    setBackendError("");
    if (stops.length > 0) {
      setPickupId((prev) =>
        stops.some((l: CampusLocation) => l.id === prev) ? prev : stops[0].id,
      );
      setDropoffId((prev) =>
        stops.some((l: CampusLocation) => l.id === prev)
          ? prev
          : stops[1]?.id || stops[0].id,
      );
    }
  }, []);

  const refreshState = useCallback(async () => {
    if (!identity) return;
    try {
      await fetchStateForIdentity(identity);
    } catch (error) {
      setBackendConnected(false);
      setBackendError(
        error instanceof Error
          ? error.message
          : "Could not refresh data from the backend.",
      );
    }
  }, [fetchStateForIdentity, identity]);

  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(IDENTITY_STORAGE_KEY)
      .then(async (raw) => {
        if (!active) return;
        if (raw) {
          const parsed = JSON.parse(raw) as AuthIdentity;
          setIdentity(parsed);
          await fetchStateForIdentity(parsed).catch((error: unknown) => {
            if (!active) return;
            setBackendConnected(false);
            setBackendError(
              error instanceof Error ? error.message : "Backend unavailable.",
            );
          });
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) {
          setAuthReady(true);
          setAccountReady(true);
        }
      });

    return () => {
      active = false;
    };
  }, [fetchStateForIdentity]);

  useEffect(() => {
    if (!identity) return;
    refreshState();
    const timer = setInterval(refreshState, 3000);
    return () => clearInterval(timer);
  }, [identity, refreshState]);

  const signIn = useCallback(
    async ({
      email,
      fullName,
      expectedRole,
      phone,
      plateNumber,
    }: SignInInput): Promise<SignInResult> => {
      const normalizedEmail = email.trim().toLowerCase();
      const normalizedName =
        fullName.trim().replace(/\s+/g, " ") || normalizedEmail.split("@")[0];
      const normalizedPhone = phone.trim();

      setAuthError("");

      if (expectedRole === "driver") {
        const res = await fetchWithTimeout(`${API_BASE_URL}/api/auth/login`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: normalizedEmail, role: "driver" }),
        });
        const body = await res.json().catch(() => ({}));

        if (res.status === 404) {
          await requestJson("/api/driver-applications", {
            method: "POST",
            body: JSON.stringify({
              email: normalizedEmail,
              name: normalizedName,
              phone: normalizedPhone,
              plateNumber: plateNumber.trim().toUpperCase(),
            }),
          });
          return "application_submitted";
        }

        if (!res.ok) {
          throw new Error(body.error || "Unable to sign in as driver.");
        }
        if (!body.verified) {
          return "pending_approval";
        }

        const nextIdentity: AuthIdentity = {
          userId: String(body.userId),
          email: normalizedEmail,
          fullName: normalizedName,
          phone: normalizedPhone,
          role: "driver",
          driverId: String(body.userId),
        };
        await fetchStateForIdentity(nextIdentity);
        setIdentity(nextIdentity);
        setAccountReady(true);
        await AsyncStorage.setItem(
          IDENTITY_STORAGE_KEY,
          JSON.stringify(nextIdentity),
        ).catch(() => {});
        return "signed_in";
      }

      const loginData = await requestJson<any>("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({
          email: normalizedEmail,
          role: expectedRole,
          fullName: normalizedName,
          phone: normalizedPhone,
        }),
      });

      if (expectedRole === "student") {
        await requestJson(`/api/students/${loginData.userId}`, {
          method: "PATCH",
          body: JSON.stringify({
            fullName: normalizedName,
            phone: normalizedPhone || undefined,
          }),
        }).catch(() => {});
      }

      const nextIdentity: AuthIdentity = {
        userId: String(loginData.userId),
        email: normalizedEmail,
        fullName: normalizedName,
        phone: normalizedPhone,
        role: expectedRole,
        driverId: null,
      };

      await fetchStateForIdentity(nextIdentity);
      setIdentity(nextIdentity);
      setAccountReady(true);
      await AsyncStorage.setItem(
        IDENTITY_STORAGE_KEY,
        JSON.stringify(nextIdentity),
      ).catch(() => {});
      return "signed_in";
    },
    [fetchStateForIdentity],
  );

  const signOut = useCallback(async () => {
    setIdentity(null);
    setActiveRideId(null);
    setState(FALLBACK_STATE);
    setBackendConnected(false);
    setBackendError("");
    setAuthError("");
    setAccountReady(true);
    await AsyncStorage.removeItem(IDENTITY_STORAGE_KEY).catch(() => {});
  }, []);

  const clearAuthError = useCallback(() => setAuthError(""), []);

  const saveGpsLocation = useCallback(
    async (lat: number, lng: number): Promise<CampusLocation> => {
      if (!identity) throw new Error("Not signed in.");
      const raw = await requestJson<any>("/api/locations/gps", {
        method: "POST",
        body: JSON.stringify({
          studentId: identity.userId,
          latitude: lat,
          longitude: lng,
        }),
      });
      await refreshState();
      return mapStop(raw);
    },
    [identity, refreshState],
  );

  const updateStudentProfile = useCallback(
    async (patch: Partial<StudentProfile>) => {
      if (!identity) return;
      if (patch.name !== undefined || patch.phone !== undefined) {
        await requestJson(`/api/students/${identity.userId}`, {
          method: "PATCH",
          body: JSON.stringify({
            ...(patch.name !== undefined ? { fullName: patch.name } : {}),
            ...(patch.phone !== undefined ? { phone: patch.phone } : {}),
          }),
        });
      }
      setState((prev) => ({
        ...prev,
        profile: { ...prev.profile, ...patch },
      }));
      await refreshState();
    },
    [identity, refreshState],
  );

  const createRide = useCallback(
    async ({
      pickupId: reqPickupId,
      dropoffId: reqDropoffId,
      rideType,
      paymentMethod,
      driverNote,
    }: CreateRideInput): Promise<Ride> => {
      if (!identity) throw new Error("Not signed in.");
      const raw = await requestJson<any>("/api/rides", {
        method: "POST",
        body: JSON.stringify({
          studentId: identity.userId,
          pickupLocationId: reqPickupId,
          dropoffLocationId: reqDropoffId,
          rideType,
          passengers: rideType === "private" ? 3 : 1,
          paymentMethod: paymentMethod === "Campus Wallet" ? "wallet" : "cash",
          driverNote,
        }),
      });
      await refreshState();
      return mapRide(raw);
    },
    [identity, refreshState],
  );

  const cancelRide = useCallback(
    async (rideId: string) => {
      if (!identity) return;
      await requestJson(`/api/rides/${rideId}/cancel`, {
        method: "POST",
        body: JSON.stringify({ studentId: identity.userId }),
      });
      await refreshState();
    },
    [identity, refreshState],
  );

  const rateRide = useCallback(
    async (rideId: string, rating: number, feedbackTags: string[]) => {
      if (!identity) return;
      await requestJson(`/api/rides/${rideId}/rate`, {
        method: "POST",
        body: JSON.stringify({
          studentId: identity.userId,
          rating,
          feedback: feedbackTags.join(", "),
        }),
      });
      await refreshState();
    },
    [identity, refreshState],
  );

  const submitTicket = useCallback(
    async ({
      category,
      tripCode,
      message,
    }: {
      category: string;
      tripCode: string;
      message: string;
    }) => {
      if (!identity) return;
      await requestJson("/api/tickets", {
        method: "POST",
        body: JSON.stringify({
          studentId: identity.userId,
          tripCode,
          category,
          message,
        }),
      });
      await refreshState();
    },
    [identity, refreshState],
  );

  const assignDriverToRide = useCallback(
    async (rideId: string, driverId: string) => {
      await requestJson(`/api/rides/${rideId}/assign`, {
        method: "PATCH",
        body: JSON.stringify({
          driverId,
          ...(identity?.role === "admin" ? { adminEmail: identity.email } : {}),
        }),
      });
      await refreshState();
    },
    [identity, refreshState],
  );

  const updateRideStatus = useCallback(
    async (
      rideId: string,
      status: RideStatus,
      pickupCodeInput?: string,
    ): Promise<{ ok: boolean; error?: string }> => {
      const targetRide = state.rides.find((r) => r.id === rideId);
      const targetDriverId =
        identity?.role === "driver"
          ? identity.driverId || identity.userId
          : targetRide?.driverId;
      if (!targetDriverId) {
        return { ok: false, error: "No driver assigned to this ride." };
      }

      try {
        await requestJson(`/api/rides/${rideId}/status`, {
          method: "PATCH",
          body: JSON.stringify({
            driverId: targetDriverId,
            status: toBackendStatus(status),
            pin: pickupCodeInput,
          }),
        });
        await refreshState();
        return { ok: true };
      } catch (error) {
        return {
          ok: false,
          error:
            error instanceof Error
              ? error.message
              : "Could not update ride status.",
        };
      }
    },
    [identity, refreshState, state.rides],
  );

  const addDriver = useCallback(
    async ({
      name,
      email,
      plateNumber,
      phone,
    }: {
      name: string;
      email: string;
      plateNumber: string;
      phone: string;
      vehicleModel: string;
    }) => {
      if (!identity) return;
      await requestJson("/api/drivers", {
        method: "POST",
        body: JSON.stringify({
          adminEmail: identity.email,
          name,
          email,
          plateNumber,
          phone,
        }),
      });
      await refreshState();
    },
    [identity, refreshState],
  );

  const updateDriver = useCallback(
    async (driverId: string, patch: Partial<Driver>) => {
      if (!identity) return;
      await requestJson(`/api/drivers/${driverId}`, {
        method: "PATCH",
        body: JSON.stringify({
          ...(patch.status !== undefined ? { status: patch.status } : {}),
          ...(patch.verified !== undefined
            ? { verified: patch.verified, adminEmail: identity.email }
            : {}),
        }),
      });
      await refreshState();
    },
    [identity, refreshState],
  );

  const updateFares = useCallback(
    async (fares: FareConfig) => {
      if (!identity) return;
      await requestJson("/api/fares", {
        method: "PATCH",
        body: JSON.stringify({
          adminEmail: identity.email,
          sharedFare: fares.sharedFare,
          privateFare: fares.privateFare,
        }),
      });
      await refreshState();
    },
    [identity, refreshState],
  );

  const addLocation = useCallback(
    async ({ name, subtitle }: { name: string; subtitle: string }) => {
      if (!identity) return;
      await requestJson("/api/locations", {
        method: "POST",
        body: JSON.stringify({
          adminEmail: identity.email,
          name,
          type: subtitle ? "other" : "other",
          latitude: 6.8935,
          longitude: 3.7185,
        }),
      });
      await refreshState();
    },
    [identity, refreshState],
  );

  const updateTicketStatus = useCallback(
    async (ticketId: string, status: "open" | "resolved") => {
      if (!identity) return;
      await requestJson(`/api/tickets/${ticketId}`, {
        method: "PATCH",
        body: JSON.stringify({
          adminEmail: identity.email,
          status,
        }),
      });
      await refreshState();
    },
    [identity, refreshState],
  );

  const syncCampusPlaces = useCallback(async () => {
    await refreshState();
  }, [refreshState]);

  return (
    <BuMoveContext.Provider
      value={{
        state,
        backendConnected,
        backendError,
        authReady,
        accountReady,
        identity,
        authError,
        clearAuthError,
        hasActiveSession: Boolean(identity),
        activeRideId,
        setActiveRideId,
        pickupId,
        setPickupId,
        dropoffId,
        setDropoffId,
        refreshState,
        signIn,
        signOut,
        saveGpsLocation,
        updateStudentProfile,
        createRide,
        cancelRide,
        rateRide,
        submitTicket,
        assignDriverToRide,
        updateRideStatus,
        addDriver,
        updateDriver,
        updateFares,
        addLocation,
        updateTicketStatus,
        syncCampusPlaces,
      }}
    >
      {children}
    </BuMoveContext.Provider>
  );
}

export function useBuMove() {
  const ctx = useContext(BuMoveContext);
  if (!ctx) throw new Error("useBuMove must be used inside BuMoveProvider");
  return ctx;
}
