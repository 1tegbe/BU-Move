require("dotenv").config();
const express = require("express");
const cors = require("cors");
const { randomUUID } = require("node:crypto");

const app = express();
app.use(cors());
app.use(express.json());

const PORT = Number(process.env.PORT) || 3000;
const BABCOCK_CENTER = { lat: 6.894, lng: 3.7187 };

function haversineKm(lat1, lng1, lat2, lng2) {
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return Number(
    Math.max(
      0.2,
      2 * 6371 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)),
    ).toFixed(2),
  );
}

const INITIAL_LOCATIONS = [
  {
    id: "mandela-hall",
    name: "Nelson Mandela Hall",
    shortName: "Mandela Hall",
    subtitle: "Male hostel · Babcock University",
    zone: "Residential",
    lat: 6.8924,
    lng: 3.7176,
    distanceFromMandelaKm: 0,
    etaMinutesFromMandela: 0,
  },
  {
    id: "university-library",
    name: "Babcock University Library",
    shortName: "Library",
    subtitle: "Laz Otti Memorial Library · Academic zone",
    zone: "Academic",
    lat: 6.8951,
    lng: 3.7204,
    distanceFromMandelaKm: 0.5,
    etaMinutesFromMandela: 3,
  },
  {
    id: "school-of-computing",
    name: "School of Computing & Engineering",
    shortName: "Computing",
    subtitle: "Academic zone · Babcock University",
    zone: "Academic",
    lat: 6.8944,
    lng: 3.7171,
    distanceFromMandelaKm: 0.4,
    etaMinutesFromMandela: 2,
  },
  {
    id: "cafeteria",
    name: "Babcock University Cafeteria",
    shortName: "Cafeteria",
    subtitle: "Main dining court · Central road",
    zone: "Campus Life",
    lat: 6.8929,
    lng: 3.7199,
    distanceFromMandelaKm: 0.4,
    etaMinutesFromMandela: 2,
  },
  {
    id: "bethel-hall",
    name: "Bethel Amber Hall",
    shortName: "Bethel Hall",
    subtitle: "Hostel zone · Babcock University",
    zone: "Residential",
    lat: 6.8915,
    lng: 3.7186,
    distanceFromMandelaKm: 0.3,
    etaMinutesFromMandela: 2,
  },
  {
    id: "queen-esther-hall",
    name: "Queen Esther Hall",
    shortName: "Queen Esther",
    subtitle: "Female hostel · Babcock University",
    zone: "Residential",
    lat: 6.8936,
    lng: 3.7163,
    distanceFromMandelaKm: 0.4,
    etaMinutesFromMandela: 2,
  },
  {
    id: "law-library",
    name: "School of Law & Security Studies",
    shortName: "Law & Security",
    subtitle: "Law Library · Babcock University",
    zone: "Academic",
    lat: 6.8962,
    lng: 3.7182,
    distanceFromMandelaKm: 0.6,
    etaMinutesFromMandela: 3,
  },
  {
    id: "buth-hospital",
    name: "Babcock University Teaching Hospital",
    shortName: "BUTH",
    subtitle: "Medical campus · Ilishan-Remo",
    zone: "Medical",
    lat: 6.8918,
    lng: 3.7224,
    distanceFromMandelaKm: 0.8,
    etaMinutesFromMandela: 4,
  },
  {
    id: "sports-complex",
    name: "Babcock Sports Complex",
    shortName: "Stadium",
    subtitle: "University stadium & pavilion",
    zone: "Campus Life",
    lat: 6.8968,
    lng: 3.7212,
    distanceFromMandelaKm: 0.9,
    etaMinutesFromMandela: 4,
  },
  {
    id: "main-gate",
    name: "Babcock University Main Gate",
    shortName: "Main Gate",
    subtitle: "Ilishan-Remo campus entrance",
    zone: "Perimeter",
    lat: 6.8899,
    lng: 3.7189,
    distanceFromMandelaKm: 0.7,
    etaMinutesFromMandela: 3,
  },
];

let locations = structuredClone(INITIAL_LOCATIONS);
let drivers = [];
let rides = [];
const gpsLocations = new Map();
const currentGpsByEmail = new Map();
let tickets = [];
let fares = { sharedFare: 300, privateFare: 800 };
let campusSyncedFromGoogle = false;

const authCache = new Map();
const authCacheTtlMs = 30000;
const adminEmails = new Set(
  String(process.env.ADMIN_EMAILS || "")
    .split(",")
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean),
);
const driverAccounts = new Map(
  String(process.env.DRIVER_ACCOUNTS || "")
    .split(",")
    .map((entry) => entry.trim().split("="))
    .filter(([email, driverId]) => email && driverId)
    .map(([email, driverId]) => [email.trim().toLowerCase(), driverId.trim()]),
);

function isGmailAddress(email) {
  return /^[^\s@]+@gmail\.com$/i.test(email);
}

function isValidPhoneNumber(phone) {
  const digits = phone.replace(/\D/g, "");
  return (
    /^\+?[\d\s().-]{7,20}$/.test(phone) &&
    digits.length >= 7 &&
    digits.length <= 15
  );
}

async function getRole(email) {
  const normalizedEmail = email.toLowerCase();
  if (adminEmails.has(normalizedEmail))
    return { role: "admin", driverId: null };

  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
    throw new Error(
      "Role verification is unavailable. Configure SUPABASE_SERVICE_ROLE_KEY on the backend.",
    );
  }
  const query = new URLSearchParams({
    select: "id,auth_user_id,verified",
    email: `eq.${normalizedEmail}`,
    limit: "1",
  });
  const response = await fetch(databaseUrl("drivers", query), {
    headers: serviceDatabaseHeaders(),
  });
  if (!response.ok)
    throw new Error(`Driver account lookup failed (${response.status}).`);
  const driversWithEmail = await response.json();
  if (driversWithEmail[0]) {
    if (!isGmailAddress(normalizedEmail)) {
      throw new Error("Driver accounts must use a Gmail address.");
    }
    return {
      role: driversWithEmail[0].verified ? "driver" : "driver_applicant",
      driverId: driversWithEmail[0].id,
      authUserId: driversWithEmail[0].auth_user_id,
    };
  }

  const mappedDriverId = driverAccounts.get(normalizedEmail);
  if (mappedDriverId) {
    if (!isGmailAddress(normalizedEmail)) {
      throw new Error("Driver accounts must use a Gmail address.");
    }
    const mappedDriver = await getDriver(mappedDriverId);
    if (mappedDriver) {
      return {
        role: mappedDriver.verified ? "driver" : "driver_applicant",
        driverId: mappedDriver.id,
        authUserId: mappedDriver.authUserId,
      };
    }
  }

  const domain = String(
    process.env.STUDENT_EMAIL_DOMAIN || "student.babcock.edu.ng",
  )
    .trim()
    .toLowerCase();
  if (normalizedEmail.endsWith(`@${domain}`))
    return { role: "student", driverId: null };
  return null;
}

function mapStudentProfile(row) {
  return {
    name: row.full_name,
    email: row.email,
    phone: row.phone || "",
    hall: row.hall,
    verified: row.verified,
    preferredPayment: row.preferred_payment,
    savedPlaces: Array.isArray(row.saved_places) ? row.saved_places : [],
    trustedContacts: Array.isArray(row.trusted_contacts)
      ? row.trusted_contacts
      : [],
  };
}

function databaseUrl(table, query = "") {
  const suffix = query ? `?${query}` : "";
  return `${process.env.SUPABASE_URL.replace(/\/$/, "")}/rest/v1/${table}${suffix}`;
}

function userDatabaseHeaders(token, prefer) {
  return {
    apikey: process.env.SUPABASE_ANON_KEY,
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
    ...(prefer ? { Prefer: prefer } : {}),
  };
}

function serviceDatabaseHeaders(prefer) {
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!serviceKey)
    throw new Error(
      "SUPABASE_SERVICE_ROLE_KEY is required for server-side driver data.",
    );
  return {
    apikey: serviceKey,
    Authorization: `Bearer ${serviceKey}`,
    "Content-Type": "application/json",
    ...(prefer ? { Prefer: prefer } : {}),
  };
}

function mapDriver(row) {
  return {
    id: row.id,
    email: row.email || undefined,
    authUserId: row.auth_user_id || null,
    name: row.name,
    phone: row.phone,
    rating: Number(row.rating),
    totalTrips: Number(row.total_trips),
    vehicleModel: row.vehicle_model,
    vehicleColor: row.vehicle_color,
    plateNumber: row.plate_number,
    status: row.status,
    verified: row.verified,
    lat: Number(row.lat),
    lng: Number(row.lng),
  };
}

function publicDriver(driver) {
  const { authUserId: _authUserId, ...visibleDriver } = driver;
  return visibleDriver;
}

function toDriverRow(driver) {
  return {
    id: driver.id,
    email: driver.email || null,
    auth_user_id: driver.authUserId || null,
    name: driver.name,
    phone: driver.phone,
    rating: driver.rating,
    total_trips: driver.totalTrips,
    vehicle_model: driver.vehicleModel,
    vehicle_color: driver.vehicleColor,
    plate_number: driver.plateNumber,
    status: driver.status,
    verified: driver.verified,
    lat: driver.lat,
    lng: driver.lng,
  };
}

async function getDrivers() {
  const response = await fetch(
    databaseUrl("drivers", "select=*&order=id.asc"),
    {
      headers: serviceDatabaseHeaders(),
    },
  );
  if (!response.ok)
    throw new Error(`Supabase drivers lookup failed (${response.status}).`);
  const rows = await response.json();
  return rows.map(mapDriver);
}

async function getDriver(id) {
  const query = new URLSearchParams({
    select: "*",
    id: `eq.${id}`,
    limit: "1",
  });
  const response = await fetch(databaseUrl("drivers", query), {
    headers: serviceDatabaseHeaders(),
  });
  if (!response.ok)
    throw new Error(`Supabase driver lookup failed (${response.status}).`);
  const rows = await response.json();
  return rows[0] ? mapDriver(rows[0]) : null;
}

async function insertDriver(driver) {
  const response = await fetch(databaseUrl("drivers"), {
    method: "POST",
    headers: serviceDatabaseHeaders("return=representation"),
    body: JSON.stringify(toDriverRow(driver)),
  });
  if (!response.ok)
    throw new Error(`Supabase driver creation failed (${response.status}).`);
  const rows = await response.json();
  if (!rows[0]) throw new Error("Supabase did not return the created driver.");
  return mapDriver(rows[0]);
}

async function updateDriver(id, changes) {
  const row = {};
  if (Object.prototype.hasOwnProperty.call(changes, "name"))
    row.name = changes.name;
  if (Object.prototype.hasOwnProperty.call(changes, "email"))
    row.email = changes.email;
  if (Object.prototype.hasOwnProperty.call(changes, "phone"))
    row.phone = changes.phone;
  if (Object.prototype.hasOwnProperty.call(changes, "plateNumber"))
    row.plate_number = changes.plateNumber;
  if (Object.prototype.hasOwnProperty.call(changes, "status"))
    row.status = changes.status;
  if (Object.prototype.hasOwnProperty.call(changes, "verified"))
    row.verified = changes.verified;
  if (Object.prototype.hasOwnProperty.call(changes, "lat"))
    row.lat = changes.lat;
  if (Object.prototype.hasOwnProperty.call(changes, "lng"))
    row.lng = changes.lng;
  if (Object.prototype.hasOwnProperty.call(changes, "totalTrips"))
    row.total_trips = changes.totalTrips;
  const query = new URLSearchParams({ id: `eq.${id}`, select: "*" });
  const response = await fetch(databaseUrl("drivers", query), {
    method: "PATCH",
    headers: serviceDatabaseHeaders("return=representation"),
    body: JSON.stringify(row),
  });
  if (!response.ok)
    throw new Error(`Supabase driver update failed (${response.status}).`);
  const rows = await response.json();
  return rows[0] ? mapDriver(rows[0]) : null;
}

async function readStudentRow(auth, token) {
  const query = new URLSearchParams({
    select:
      "id,email,full_name,phone,hall,verified,preferred_payment,saved_places,trusted_contacts",
    id: `eq.${auth.userId}`,
    limit: "1",
  });
  const response = await fetch(databaseUrl("students", query), {
    headers: userDatabaseHeaders(token),
  });
  if (!response.ok)
    throw new Error(`Supabase student lookup failed (${response.status}).`);
  const rows = await response.json();
  return rows[0] || null;
}

async function ensureDriverAccount(auth, driverId) {
  const driver = await getDriver(driverId);
  if (!driver) throw new Error("The Supabase driver record could not be loaded.");
  if (driver.authUserId && driver.authUserId !== auth.userId) {
    throw new Error("This driver account is already linked to another BU Move user.");
  }
  if (driver.authUserId === auth.userId) return;

  const query = new URLSearchParams({
    id: `eq.${driverId}`,
    auth_user_id: "is.null",
  });
  const response = await fetch(databaseUrl("drivers", query), {
    method: "PATCH",
    headers: serviceDatabaseHeaders("return=representation"),
    body: JSON.stringify({ auth_user_id: auth.userId }),
  });
  if (!response.ok)
    throw new Error(`Unable to link the driver account (${response.status}).`);
  const rows = await response.json();
  if (!rows[0]) {
    const updatedDriver = await getDriver(driverId);
    if (updatedDriver?.authUserId !== auth.userId) {
      throw new Error("This driver account is already linked to another BU Move user.");
    }
  }
}

async function loadStudentProfile(auth, token, requestedName, requestedPhone) {
  const phone = String(requestedPhone || auth.phone || "").trim();
  if (phone && !isValidPhoneNumber(phone)) {
    throw new Error("Enter a valid phone number.");
  }
  const fullName = String(
    requestedName || auth.fullName || auth.email.split("@")[0],
  )
    .trim()
    .replace(/\s+/g, " ");
  if (fullName.length < 2) {
    throw new Error("A full name is required to create your student account.");
  }

  let student = await readStudentRow(auth, token);
  if (!student) {
    const response = await fetch(databaseUrl("students", "on_conflict=id"), {
      method: "POST",
      headers: userDatabaseHeaders(
        token,
        "resolution=ignore-duplicates,return=minimal",
      ),
      body: JSON.stringify({
        id: auth.userId,
        email: auth.email,
        full_name: fullName,
        phone,
      }),
    });
    if (!response.ok)
      throw new Error(`Supabase student account creation failed (${response.status}).`);
    student = await readStudentRow(auth, token);
  }

  if (!student) {
    throw new Error("The Supabase student account could not be loaded.");
  }

  const changes = {};
  if (student.email !== auth.email) changes.email = auth.email;
  if (typeof student.full_name !== "string" || !student.full_name.trim()) {
    changes.full_name = fullName;
  }
  if (!student.phone && phone) changes.phone = phone;
  if (Object.keys(changes).length > 0) {
    const query = new URLSearchParams({ id: `eq.${auth.userId}` });
    const response = await fetch(databaseUrl("students", query), {
      method: "PATCH",
      headers: userDatabaseHeaders(token, "return=minimal"),
      body: JSON.stringify(changes),
    });
    if (!response.ok)
      throw new Error(`Supabase student account update failed (${response.status}).`);
    student = await readStudentRow(auth, token);
  }

  if (!student || !student.full_name?.trim()) {
    throw new Error("The student record is missing a full name.");
  }

  return mapStudentProfile(student);
}

function getTokenExpiration(token) {
  try {
    const payload = JSON.parse(
      Buffer.from(token.split(".")[1], "base64url").toString("utf8"),
    );
    return Number(payload.exp) * 1000;
  } catch {
    return 0;
  }
}

async function authenticate(req, res, next) {
  const token = String(req.headers.authorization || "").replace(
    /^Bearer\s+/i,
    "",
  );
  if (!token || token === req.headers.authorization) {
    return res
      .status(401)
      .json({ error: "A valid sign-in session is required." });
  }
  if (!process.env.SUPABASE_URL || !process.env.SUPABASE_ANON_KEY) {
    return res
      .status(503)
      .json({ error: "Authentication is not configured on the backend." });
  }

  const cached = authCache.get(token);
  if (cached && cached.expiresAt > Date.now()) {
    req.auth = cached.identity;
    req.accessToken = token;
    return next();
  }

  try {
    const response = await fetch(
      `${process.env.SUPABASE_URL.replace(/\/$/, "")}/auth/v1/user`,
      {
        headers: {
          apikey: process.env.SUPABASE_ANON_KEY,
          Authorization: `Bearer ${token}`,
        },
      },
    );
    if (!response.ok)
      return res
        .status(401)
        .json({ error: "Your sign-in session is invalid or expired." });
    const user = await response.json();
    const email = String(user.email || "")
      .trim()
      .toLowerCase();
    const userId = String(user.id || "");
    if (!email || !userId || !user.email_confirmed_at) {
      return res
        .status(403)
        .json({ error: "Verify your email address before continuing." });
    }

    const account = await getRole(email);
    const applicationRequest = req.path === "/driver-applications";
    if (account?.role === "driver_applicant" || (!account && applicationRequest)) {
      if (!applicationRequest || !isGmailAddress(email)) {
        return res.status(403).json({
          error: "Your driver application is pending admin approval.",
        });
      }
      req.auth = {
        userId,
        email,
        fullName: String(user.user_metadata?.full_name || ""),
        phone: String(user.user_metadata?.phone || ""),
        role: "driver_applicant",
        driverId: account?.driverId || null,
      };
      req.accessToken = token;
      return next();
    }
    if (!account) {
      return res
        .status(403)
        .json({ error: "This email is not authorized for BU Move." });
    }
    if (account.role === "driver") {
      if (account.authUserId && account.authUserId !== userId) {
        return res.status(403).json({
          error: "This driver account is already linked to another BU Move user.",
        });
      }
      if (!(await getDriver(account.driverId))) {
        return res
          .status(403)
          .json({ error: "This driver account is not configured in Supabase." });
      }
      await ensureDriverAccount({ userId }, account.driverId);
    }

    const identity = {
      userId,
      email,
      fullName: String(user.user_metadata?.full_name || ""),
      phone: String(user.user_metadata?.phone || ""),
      role: account.role,
      driverId: account.driverId || null,
    };
    const expiresAt = Math.min(
      Date.now() + authCacheTtlMs,
      getTokenExpiration(token),
    );
    if (expiresAt > Date.now()) authCache.set(token, { identity, expiresAt });
    if (authCache.size > 1000) {
      for (const [key, value] of authCache) {
        if (value.expiresAt <= Date.now()) authCache.delete(key);
      }
      if (authCache.size > 1000)
        authCache.delete(authCache.keys().next().value);
    }
    req.auth = identity;
    req.accessToken = token;
    next();
  } catch (error) {
    console.error("Supabase session verification failed:", error);
    const roleSetupError =
      error instanceof Error &&
      (error.message.startsWith("Role verification is unavailable.") ||
      error.message.startsWith("Driver account lookup failed") ||
      error.message.startsWith("Driver accounts must use a Gmail address."));
    res.status(503).json({
      error: roleSetupError
        ? error.message
        : "Unable to verify your account role. Check the backend service key and role tables.",
    });
  }
}

function requireRoles(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.auth.role)) {
      return res
        .status(403)
        .json({ error: "You do not have permission to perform this action." });
    }
    next();
  };
}

app.get('/health', async (_req, res) => {
  if (!process.env.SUPABASE_URL || !process.env.SUPABASE_ANON_KEY) {
    return res.status(503).json({
      status: 'not_ready',
      error: 'Backend Supabase URL or anon key is missing from .env.',
    });
  }
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return res.status(503).json({
      status: 'not_ready',
      error: 'Backend is running, but SUPABASE_SERVICE_ROLE_KEY is missing from .env.',
    });
  }
  try {
    await getDrivers();
    return res.json({ status: 'ok', backend: true, supabase: true, driversTable: true });
  } catch (error) {
    console.error('Backend health check failed:', error);
    return res.status(503).json({
      status: 'not_ready',
      error: 'Supabase driver data is unavailable. Run supabase/app-data.sql and verify the backend service-role key.',
    });
  }
});

app.use("/api", authenticate);

// 1-second background countdown timer & driver GPS simulation loop
setInterval(() => {
  for (const ride of rides) {
    const pickup = locations.find((l) => l.id === ride.pickupId);
    const dropoff = locations.find((l) => l.id === ride.dropoffId);
    const driver = ride.driverId
      ? drivers.find((d) => d.id === ride.driverId)
      : null;

    if (ride.status === "en_route") {
      if (ride.etaSecondsRemaining > 0) ride.etaSecondsRemaining -= 1;
      if (driver && pickup) {
        driver.lat = Number(
          (driver.lat + (pickup.lat - driver.lat) * 0.08).toFixed(6),
        );
        driver.lng = Number(
          (driver.lng + (pickup.lng - driver.lng) * 0.08).toFixed(6),
        );
      }
      if (ride.etaSecondsRemaining === 0) ride.status = "arrived";
    } else if (ride.status === "in_progress") {
      if (ride.tripSecondsRemaining > 0) ride.tripSecondsRemaining -= 1;
      if (driver && pickup && dropoff) {
        const total = Math.max(1, ride.estimatedMinutes * 60);
        const progress = Math.min(
          1,
          Math.max(0, 1 - ride.tripSecondsRemaining / total),
        );
        driver.lat = Number(
          (pickup.lat + (dropoff.lat - pickup.lat) * progress).toFixed(6),
        );
        driver.lng = Number(
          (pickup.lng + (dropoff.lng - pickup.lng) * progress).toFixed(6),
        );
      }
      if (ride.tripSecondsRemaining === 0) {
        ride.status = "completed";
        ride.completedAt = new Date().toISOString();
        if (driver) {
          driver.status = "online";
          driver.totalTrips += 1;
          updateDriver(driver.id, {
            status: driver.status,
            totalTrips: driver.totalTrips,
          }).catch((error) =>
            console.error("Supabase driver trip update failed:", error),
          );
        }
      }
    }
  }
}, 1000);

app.get("/api/auth/me", (req, res) => {
  res.json(req.auth);
});

app.get("/api/state", async (req, res) => {
  const { role, email, driverId } = req.auth;
  try {
    drivers = await getDrivers();
  } catch (error) {
    console.error("Supabase driver load failed:", error);
    return res.status(503).json({
      error:
        "Unable to load drivers from Supabase. Check the drivers table and server service-role configuration.",
    });
  }
  const visibleRides =
    role === "admin"
      ? rides
      : role === "driver"
        ? rides.filter(
            (ride) => ride.status === "matching" || ride.driverId === driverId,
          )
        : rides.filter((ride) => ride.studentEmail === email);
  const responseRides =
    role === "driver"
      ? visibleRides.map(({ pickupCode, studentEmail, ...ride }) => ride)
      : visibleRides;
  const rideLocationIds = new Set(
    visibleRides.flatMap((ride) => [ride.pickupId, ride.dropoffId]),
  );
  const privateLocations = [...gpsLocations.values()]
    .filter((entry) =>
      role === "student"
        ? entry.ownerEmail === email
        : rideLocationIds.has(entry.location.id),
    )
    .map((entry) => entry.location);
  const assignedDriverIds = new Set(
    visibleRides
      .filter((ride) => ride.studentEmail === email && ride.driverId)
      .map((ride) => ride.driverId),
  );
  const visibleDrivers =
    role === "admin"
      ? drivers.map(publicDriver)
      : role === "driver"
        ? drivers
            .filter((driver) => driver.id === driverId && driver.verified)
            .map(({ email: _email, ...driver }) => publicDriver(driver))
        : drivers
            .filter((driver) => driver.verified)
            .map(({ email: _email, ...driver }) =>
              publicDriver({
                ...driver,
                phone: assignedDriverIds.has(driver.id) ? driver.phone : "",
              }),
            );
  let profile;
  try {
    profile =
      role === "student"
        ? await loadStudentProfile(req.auth, req.accessToken)
        : {
            name: "",
            email,
            hall: "",
            verified: false,
            preferredPayment: "Cash",
            savedPlaces: [],
            trustedContacts: [],
          };
  } catch (error) {
    console.error("Supabase student account load failed:", error);
    return res.status(503).json({
      error:
        "Unable to load your student account from Supabase. Check the students table and its row-level security policies.",
    });
  }

  res.json({
    locations: [...privateLocations, ...locations],
    drivers: visibleDrivers,
    rides: responseRides,
    profile,
    tickets:
      role === "admin"
        ? tickets
        : role === "student"
          ? tickets.filter((ticket) => ticket.studentEmail === email)
          : [],
    fares,
    campusSyncedFromGoogle,
    serverTime: new Date().toISOString(),
  });
});

app.get("/api/places/search", async (req, res) => {
  const q = String(req.query.q || "").trim();
  const apiKey = process.env.GOOGLE_MAPS_API_KEY || "";
  if (!q || !apiKey) return res.json({ places: [] });

  try {
    const r = await fetch(
      "https://places.googleapis.com/v1/places:searchText",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Goog-Api-Key": apiKey,
          "X-Goog-FieldMask":
            "places.id,places.displayName,places.formattedAddress,places.location",
        },
        body: JSON.stringify({
          textQuery: `${q} Babcock University Ilishan-Remo`,
          pageSize: 6,
          regionCode: "NG",
          locationBias: {
            circle: {
              center: {
                latitude: BABCOCK_CENTER.lat,
                longitude: BABCOCK_CENTER.lng,
              },
              radius: 2200,
            },
          },
        }),
      },
    );
    const data = await r.json();
    const mapped = (data.places || [])
      .filter((p) => p.location && p.displayName)
      .map((p) => ({
        id: `gplace-${p.id}`,
        name: p.displayName.text,
        shortName: p.displayName.text.slice(0, 18),
        subtitle: p.formattedAddress || "Babcock University",
        zone: "Campus",
        lat: p.location.latitude,
        lng: p.location.longitude,
        placeId: p.id,
        distanceFromMandelaKm: haversineKm(
          locations[0].lat,
          locations[0].lng,
          p.location.latitude,
          p.location.longitude,
        ),
        etaMinutesFromMandela: 3,
      }));
    res.json({ places: mapped });
  } catch {
    res.json({ places: [] });
  }
});

app.post("/api/campus/sync-places", requireRoles("admin"), (_req, res) => {
  campusSyncedFromGoogle = true;
  res.json({ synced: locations.length, locations });
});

app.post("/api/locations/gps", requireRoles("student"), (req, res) => {
  const lat = Number(req.body.lat);
  const lng = Number(req.body.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    return res.status(400).json({ error: "Invalid coordinates" });
  }

  const email = req.auth.email;
  const previousId = currentGpsByEmail.get(email);
  if (
    previousId &&
    !rides.some(
      (ride) => ride.pickupId === previousId || ride.dropoffId === previousId,
    )
  ) {
    gpsLocations.delete(previousId);
  }
  const existing = {
    id: `gps-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    name: "My Live GPS Location",
    shortName: "My Location",
    subtitle: `${lat.toFixed(5)}, ${lng.toFixed(5)} · Live GPS`,
    zone: "Live GPS",
    lat,
    lng,
    distanceFromMandelaKm: 0.4,
    etaMinutesFromMandela: 2,
  };
  gpsLocations.set(existing.id, { ownerEmail: email, location: existing });
  currentGpsByEmail.set(email, existing.id);
  res.status(201).json(existing);
});

app.post("/api/locations", requireRoles("admin"), (req, res) => {
  const { name, subtitle, zone } = req.body;
  if (!name) return res.status(400).json({ error: "Name required" });
  const loc = {
    id: `loc-${Date.now()}`,
    name,
    shortName: name.slice(0, 16),
    subtitle: subtitle || "Main entrance",
    zone: zone || "Campus",
    lat: BABCOCK_CENTER.lat + (Math.random() - 0.5) * 0.004,
    lng: BABCOCK_CENTER.lng + (Math.random() - 0.5) * 0.004,
    distanceFromMandelaKm: 0.6,
    etaMinutesFromMandela: 3,
  };
  locations.push(loc);
  res.status(201).json(loc);
});

app.post("/api/rides", requireRoles("student"), async (req, res) => {
  const {
    pickupId,
    dropoffId,
    dropoffPlace,
    rideType,
    paymentMethod,
    driverNote,
  } = req.body;
  let studentProfile;
  try {
    studentProfile = await loadStudentProfile(req.auth, req.accessToken);
  } catch (error) {
    console.error("Supabase student account load failed:", error);
    return res
      .status(503)
      .json({ error: "Unable to load your student account from Supabase." });
  }
  const gpsPickup = gpsLocations.get(pickupId);
  const pickup =
    (gpsPickup?.ownerEmail === req.auth.email ? gpsPickup.location : null) ||
    locations.find((l) => l.id === pickupId);
  let dropoff = locations.find((l) => l.id === dropoffId);
  if (!dropoff && dropoffPlace) {
    locations.push(dropoffPlace);
    dropoff = dropoffPlace;
  }
  if (!pickup || !dropoff)
    return res.status(400).json({ error: "Invalid campus stop" });

  const km = haversineKm(pickup.lat, pickup.lng, dropoff.lat, dropoff.lng);
  const min = Math.max(2, Math.round(km * 3.5));
  const ride = {
    id: `ride-${Date.now()}`,
    receiptCode: `BU-${Math.floor(10500 + Math.random() * 89000)}`,
    studentName: studentProfile.name,
    studentEmail: req.auth.email,
    pickupId: pickup.id,
    pickupName: pickup.name,
    pickupLat: pickup.lat,
    pickupLng: pickup.lng,
    dropoffId: dropoff.id,
    dropoffName: dropoff.name,
    dropoffLat: dropoff.lat,
    dropoffLng: dropoff.lng,
    rideType: rideType === "private" ? "private" : "shared",
    fareNaira: rideType === "private" ? fares.privateFare : fares.sharedFare,
    paymentMethod: paymentMethod === "Campus Wallet" ? "Campus Wallet" : "Cash",
    driverNote: driverNote || "",
    pickupCode: String(Math.floor(1000 + Math.random() * 9000)),
    status: "matching",
    driverId: null,
    distanceKm: km,
    estimatedMinutes: min,
    etaSecondsRemaining: 120,
    tripSecondsRemaining: min * 60,
    createdAt: new Date().toISOString(),
    completedAt: null,
    rating: null,
    feedbackTags: [],
  };
  rides.unshift(ride);
  res.status(201).json(ride);
});

app.patch(
  "/api/rides/:id/assign",
  requireRoles("admin", "driver"),
  async (req, res) => {
    const ride = rides.find((r) => r.id === req.params.id);
    if (!ride) return res.status(404).json({ error: "Ride not found" });
    if (ride.status !== "matching")
      return res.status(409).json({ error: "Ride is no longer available." });
    try {
      const driverId =
        req.auth.role === "driver" ? req.auth.driverId : req.body.driverId;
      const driver = await getDriver(driverId);
      if (!driver) return res.status(404).json({ error: "Driver not found." });
      if (!driver.verified) {
        return res.status(403).json({
          error: "This driver has not been approved for campus trips.",
        });
      }
      if (driver.status !== "online")
        return res.status(409).json({ error: "Driver is not available." });
      const updatedDriver = await updateDriver(driver.id, { status: "busy" });
      if (!updatedDriver)
        return res.status(404).json({ error: "Driver not found." });
      drivers = drivers.map((item) =>
        item.id === updatedDriver.id ? updatedDriver : item,
      );
      driver.status = "busy";
      ride.driverId = driver.id;
      ride.status = "en_route";
      ride.etaSecondsRemaining = 120;
      const responseRide =
        req.auth.role === "driver"
          ? (({ pickupCode, studentEmail, ...rideData }) => rideData)(ride)
          : ride;
      res.json({ ride: responseRide, driver: publicDriver(updatedDriver) });
    } catch (error) {
      console.error("Supabase driver assignment failed:", error);
      res
        .status(503)
        .json({ error: "Unable to assign this driver from Supabase." });
    }
  },
);

app.post("/api/rides/:id/cancel", requireRoles("student"), async (req, res) => {
  const ride = rides.find((item) => item.id === req.params.id);
  if (!ride) return res.status(404).json({ error: "Ride not found." });
  if (ride.studentEmail !== req.auth.email) {
    return res
      .status(403)
      .json({ error: "This ride belongs to another student." });
  }
  if (!["matching", "en_route", "arrived"].includes(ride.status)) {
    return res
      .status(409)
      .json({ error: "This ride can no longer be cancelled." });
  }

  ride.status = "cancelled";
  const driver =
    ride.driverId && drivers.find((item) => item.id === ride.driverId);
  if (driver) {
    try {
      const updatedDriver = await updateDriver(driver.id, { status: "online" });
      if (updatedDriver)
        drivers = drivers.map((item) =>
          item.id === updatedDriver.id ? updatedDriver : item,
        );
    } catch (error) {
      console.error(
        "Supabase driver release failed after ride cancellation:",
        error,
      );
      return res
        .status(503)
        .json({
          error: "Ride cancellation could not update driver availability.",
        });
    }
    driver.status = "online";
  }
  res.json({ id: ride.id, status: ride.status });
});

app.patch(
  "/api/rides/:id/status",
  requireRoles("admin", "driver"),
  async (req, res) => {
    const ride = rides.find((r) => r.id === req.params.id);
    if (!ride) return res.status(404).json({ error: "Ride not found" });
    if (req.auth.role === "driver" && ride.driverId !== req.auth.driverId) {
      return res
        .status(403)
        .json({ error: "This ride is assigned to another driver." });
    }
    const { status, pickupCodeInput } = req.body;
    const nextStatus = {
      en_route: ["arrived"],
      arrived: ["in_progress"],
      in_progress: ["completed"],
    };
    if (status === "cancelled" && req.auth.role === "admin") {
      if (["completed", "cancelled"].includes(ride.status)) {
        return res
          .status(409)
          .json({ error: "This ride is already finished." });
      }
    } else if (
      !nextStatus[ride.status] ||
      !nextStatus[ride.status].includes(status)
    ) {
      return res
        .status(409)
        .json({ error: "That ride status change is not allowed." });
    }
    if (
      status === "in_progress" &&
      String(pickupCodeInput || "").trim() !== ride.pickupCode
    ) {
      return res
        .status(400)
        .json({ error: "Pickup code does not match student 4-digit PIN." });
    }
    if (status === "completed" || status === "cancelled") {
      try {
        const drv = ride.driverId && (await getDriver(ride.driverId));
        if (drv) {
          const updatedDriver = await updateDriver(drv.id, {
            status: "offline",
            ...(status === "completed"
              ? { totalTrips: drv.totalTrips + 1 }
              : {}),
          });
          if (!updatedDriver)
            return res
              .status(404)
              .json({ error: "Assigned driver not found." });
          drivers = drivers.map((item) =>
            item.id === updatedDriver.id ? updatedDriver : item,
          );
        }
      } catch (error) {
        console.error("Supabase driver trip update failed:", error);
        return res
          .status(503)
          .json({ error: "Unable to save driver availability to Supabase." });
      }
    }
    ride.status = status;
    if (status === "arrived") ride.etaSecondsRemaining = 0;
    if (status === "in_progress")
      ride.tripSecondsRemaining = ride.estimatedMinutes * 60;
    if (status === "completed") {
      ride.tripSecondsRemaining = 0;
      ride.completedAt = new Date().toISOString();
    }
    if (req.auth.role === "driver") {
      const { pickupCode, studentEmail, ...rideData } = ride;
      return res.json(rideData);
    }
    res.json(ride);
  },
);

app.post("/api/rides/:id/rate", requireRoles("student"), (req, res) => {
  const ride = rides.find((r) => r.id === req.params.id);
  if (!ride) return res.status(404).json({ error: "Ride not found" });
  if (ride.studentEmail !== req.auth.email)
    return res
      .status(403)
      .json({ error: "This ride belongs to another student." });
  if (ride.status !== "completed")
    return res
      .status(409)
      .json({ error: "Only completed rides can be rated." });
  const rating = Number(req.body.rating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return res.status(400).json({ error: "Rating must be between 1 and 5." });
  }
  ride.rating = rating;
  ride.feedbackTags = Array.isArray(req.body.feedbackTags)
    ? req.body.feedbackTags
    : [];
  res.json(ride);
});

app.post("/api/drivers", requireRoles("admin"), async (req, res) => {
  const { name, email, phone, plateNumber, vehicleModel } = req.body;
  const normalizedEmail = String(email || "").trim().toLowerCase();
  const normalizedPhone = String(phone || "").trim();
  if (
    String(name || "").trim().length < 2 ||
    String(plateNumber || "").trim().length < 3 ||
    !isGmailAddress(normalizedEmail) ||
    !isValidPhoneNumber(normalizedPhone)
  ) {
    return res
      .status(400)
      .json({ error: "Enter a full name, Gmail address, valid phone number, and keke number." });
  }
  const drv = {
    id: `drv-${randomUUID()}`,
    email: normalizedEmail,
    name: String(name).trim(),
    phone: normalizedPhone,
    rating: 5.0,
    totalTrips: 0,
    vehicleModel: String(vehicleModel || "Keke Shared"),
    vehicleColor: "",
    plateNumber: String(plateNumber).trim().toUpperCase(),
    status: "online",
    verified: true,
    lat: BABCOCK_CENTER.lat,
    lng: BABCOCK_CENTER.lng,
  };
  try {
    const savedDriver = await insertDriver(drv);
    drivers.push(savedDriver);
    res.status(201).json(savedDriver);
  } catch (error) {
    console.error("Supabase driver creation failed:", error);
    res.status(503).json({ error: "Unable to save the driver to Supabase." });
  }
});

app.post("/api/driver-applications", async (req, res) => {
  if (req.auth.role !== "driver_applicant") {
    return res.status(403).json({
      error: "Only an unregistered Gmail account can apply as a driver.",
    });
  }

  const name = String(req.body.fullName || "").trim().replace(/\s+/g, " ");
  const email = String(req.body.email || "").trim().toLowerCase();
  const phone = String(req.body.phone || "").trim();
  const plateNumber = String(req.body.plateNumber || "").trim().toUpperCase();
  if (
    name.length < 2 ||
    email !== req.auth.email ||
    !isGmailAddress(email) ||
    !isValidPhoneNumber(phone) ||
    plateNumber.length < 3
  ) {
    return res.status(400).json({
      error: "Enter your full name, Gmail address, phone number, and keke number.",
    });
  }

  try {
    let application;
    if (req.auth.driverId) {
      application = await updateDriver(req.auth.driverId, {
        name,
        email,
        phone,
        plateNumber,
        status: "offline",
        verified: false,
      });
      if (!application) {
        return res.status(404).json({ error: "Driver application not found." });
      }
    } else {
      application = await insertDriver({
        id: `drv-${randomUUID()}`,
        email,
        authUserId: null,
        name,
        phone,
        rating: 5,
        totalTrips: 0,
        vehicleModel: "Keke Shared",
        vehicleColor: "",
        plateNumber,
        status: "offline",
        verified: false,
        lat: BABCOCK_CENTER.lat,
        lng: BABCOCK_CENTER.lng,
      });
    }

    drivers = [...drivers.filter((driver) => driver.id !== application.id), application];
    return res.status(202).json({
      status: "pending",
      message: "Application sent. Admin approval is required before driver access is enabled.",
    });
  } catch (error) {
    console.error("Driver application could not be saved:", error);
    return res.status(503).json({
      error: "Unable to save your driver application. Check the backend service key and drivers table.",
    });
  }
});

app.patch(
  "/api/drivers/:id",
  requireRoles("admin", "driver"),
  async (req, res) => {
    let drv;
    try {
      drv = await getDriver(req.params.id);
    } catch (error) {
      console.error("Supabase driver lookup failed:", error);
      return res
        .status(503)
        .json({ error: "Unable to load the driver from Supabase." });
    }
    if (!drv) return res.status(404).json({ error: "Driver not found" });
    if (req.auth.role === "driver" && drv.id !== req.auth.driverId) {
      return res
        .status(403)
        .json({ error: "You can only update your own driver account." });
    }
    if (Object.prototype.hasOwnProperty.call(req.body, "verified")) {
      if (req.auth.role !== "admin") {
        return res.status(403).json({
          error: "Only an admin can approve a driver account.",
        });
      }
      if (typeof req.body.verified !== "boolean") {
        return res.status(400).json({ error: "Verification must be true or false." });
      }
      if (!req.body.verified && drv.status === "busy") {
        return res.status(409).json({
          error: "A driver on an active ride cannot be unapproved.",
        });
      }
      try {
        const updatedDriver = await updateDriver(drv.id, {
          verified: req.body.verified,
          ...(!req.body.verified ? { status: "offline" } : {}),
        });
        if (!updatedDriver)
          return res.status(404).json({ error: "Driver not found." });
        drivers = drivers.map((item) =>
          item.id === updatedDriver.id ? updatedDriver : item,
        );
        return res.json(publicDriver(updatedDriver));
      } catch (error) {
        console.error("Supabase driver approval failed:", error);
        return res.status(503).json({
          error: "Unable to save driver approval in Supabase.",
        });
      }
    }
    if (req.body.status) {
      if (!["online", "offline"].includes(req.body.status)) {
        return res
          .status(400)
          .json({ error: "Driver status must be online or offline." });
      }
      if (drv.status === "busy")
        return res
          .status(409)
          .json({ error: "A driver on an active ride cannot change status." });
      if (!drv.verified && req.body.status === "online") {
        return res.status(403).json({
          error: "An unapproved driver cannot go online.",
        });
      }
      try {
        const updatedDriver = await updateDriver(drv.id, {
          status: req.body.status,
        });
        if (!updatedDriver)
          return res.status(404).json({ error: "Driver not found." });
        drivers = drivers.map((item) =>
          item.id === updatedDriver.id ? updatedDriver : item,
        );
        return res.json(publicDriver(updatedDriver));
      } catch (error) {
        console.error("Supabase driver status update failed:", error);
        return res
          .status(503)
          .json({ error: "Unable to save driver status to Supabase." });
      }
    }
    res.json(publicDriver(drv));
  },
);

app.patch("/api/fares", requireRoles("admin"), (req, res) => {
  if (req.body.sharedFare) fares.sharedFare = Number(req.body.sharedFare);
  if (req.body.privateFare) fares.privateFare = Number(req.body.privateFare);
  res.json(fares);
});

app.post("/api/student/ensure", requireRoles("student"), async (req, res) => {
  try {
    const student = await loadStudentProfile(
      req.auth,
      req.accessToken,
      req.body.fullName,
      req.body.phone,
    );
    res.json({ fullName: student.name });
  } catch (error) {
    console.error("Supabase student initialization failed:", error);
    res.status(503).json({
      error:
        "Unable to save or load your student account. Check the students table and its row-level security policies.",
    });
  }
});

app.patch("/api/student", requireRoles("student"), async (req, res) => {
  try {
    await loadStudentProfile(req.auth, req.accessToken);
    const studentChanges = {};
    if (Object.prototype.hasOwnProperty.call(req.body, "hall"))
      studentChanges.hall = String(req.body.hall);
    if (Object.prototype.hasOwnProperty.call(req.body, "preferredPayment")) {
      if (!["Cash", "Campus Wallet"].includes(req.body.preferredPayment)) {
        return res
          .status(400)
          .json({ error: "Invalid preferred payment method." });
      }
      studentChanges.preferred_payment = req.body.preferredPayment;
    }
    if (Object.prototype.hasOwnProperty.call(req.body, "savedPlaces")) {
      if (!Array.isArray(req.body.savedPlaces))
        return res.status(400).json({ error: "Saved places must be a list." });
      studentChanges.saved_places = req.body.savedPlaces;
    }
    if (Object.prototype.hasOwnProperty.call(req.body, "trustedContacts")) {
      if (!Array.isArray(req.body.trustedContacts))
        return res
          .status(400)
          .json({ error: "Trusted contacts must be a list." });
      studentChanges.trusted_contacts = req.body.trustedContacts;
    }
    if (Object.prototype.hasOwnProperty.call(req.body, "name")) {
      const fullName = String(req.body.name).trim().replace(/\s+/g, " ");
      if (fullName.length < 2)
        return res
          .status(400)
          .json({ error: "Full name must be at least 2 characters." });
      studentChanges.full_name = fullName;
    }
    if (Object.prototype.hasOwnProperty.call(req.body, "phone")) {
      const phone = String(req.body.phone).trim();
      if (!isValidPhoneNumber(phone)) {
        return res.status(400).json({ error: "Enter a valid phone number." });
      }
      studentChanges.phone = phone;
    }

    if (Object.keys(studentChanges).length > 0) {
      const query = new URLSearchParams({ id: `eq.${req.auth.userId}` });
      const response = await fetch(databaseUrl("students", query), {
        method: "PATCH",
        headers: userDatabaseHeaders(req.accessToken, "return=minimal"),
        body: JSON.stringify(studentChanges),
      });
      if (!response.ok)
        throw new Error(`Supabase students update failed (${response.status}).`);
    }

    res.json(await loadStudentProfile(req.auth, req.accessToken));
  } catch (error) {
    console.error("Supabase student account update failed:", error);
    res
      .status(503)
      .json({ error: "Unable to update your student account in Supabase." });
  }
});

app.post("/api/tickets", requireRoles("student"), async (req, res) => {
  let profile;
  try {
    profile = await loadStudentProfile(req.auth, req.accessToken);
  } catch (error) {
    console.error("Supabase student account load failed:", error);
    return res
      .status(503)
      .json({ error: "Unable to load your student account from Supabase." });
  }
  const t = {
    id: `tkt-${Date.now()}`,
    studentName: profile.name,
    studentEmail: req.auth.email,
    tripCode: req.body.tripCode || "General",
    category: req.body.category || "Ride Support",
    message: req.body.message || "",
    status: "open",
    createdAt: new Date().toISOString(),
  };
  tickets.unshift(t);
  res.status(201).json(t);
});

app.patch("/api/tickets/:id", requireRoles("admin"), (req, res) => {
  const t = tickets.find((x) => x.id === req.params.id);
  if (!t) return res.status(404).json({ error: "Ticket not found" });
  t.status = req.body.status;
  res.json(t);
});

app.post("/api/demo/reset", requireRoles("admin"), (_req, res) => {
  locations = structuredClone(INITIAL_LOCATIONS);
  rides = [];
  gpsLocations.clear();
  currentGpsByEmail.clear();
  tickets = [];
  fares = { sharedFare: 300, privateFare: 800 };
  campusSyncedFromGoogle = false;
  res.json({ ok: true });
});

app.listen(PORT, "0.0.0.0", () => {
  console.log(`BU Move Expo Backend running on http://localhost:${PORT}`);
});
