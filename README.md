# BU Move — React Native (Expo) + Express App

Pure React Native (Expo SDK 58) campus keke ride-hailing app for **Babcock University (Ilishan-Remo)** with Student Booking, Driver App, Admin Dispatch, live 1-second timers, 4-digit PIN verification, live GPS (`expo-location`), and Google Maps (`react-native-maps`).

## 1. Configure Supabase sign-in

Student accounts are stored in `public.students` (`id` references `auth.users.id`); driver applications and accounts are stored separately in `public.drivers` and link directly to Auth through `auth_user_id`. Enable email OTP sign-in and set the email OTP length to 8. In **Supabase Dashboard → Authentication → Email Templates**, edit both **Confirm signup** and **Magic Link** to show `{{ .Token }}` as the 8-digit code and remove any `{{ .ConfirmationURL }}` link/button. BU Move is an Expo mobile app that asks people to enter this code; it does not currently handle confirmation-link redirects. A link opening `localhost:3000` comes from Supabase's email template falling back to its **Site URL** in **Authentication → URL Configuration**; localhost only works on the computer running the development server. With code-only templates, people should request a fresh email and enter the new code in BU Move instead of clicking the old link. Back up your database, then run [`supabase/app-data.sql`](./supabase/app-data.sql) in Supabase SQL Editor. It migrates existing student/driver links, creates standalone role records, seeds the current fleet, and drops `public.profiles` without `CASCADE`. If your student email domain is not `student.babcock.edu.ng`, update the matching domain in that migration before running it. Then run [`supabase/students-rls.sql`](./supabase/students-rls.sql) to restrict student rows to their owner and keep driver rows backend-only. The migration will stop rather than remove any unhandled foreign-key dependency on `profiles`; review that dependency before retrying.

Copy `.env.example` to `.env`, then set:

- `SUPABASE_URL` and `SUPABASE_ANON_KEY` for the backend.
- `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY` to the same project values for the app. These are the public client settings; never put a Supabase service-role key in the app.
- `SUPABASE_SERVICE_ROLE_KEY` from Supabase API settings for the backend only. It is required to verify driver accounts and read/update the protected driver table; keep it only in the ignored root `.env` file and never expose it to Expo. The app's `/health` check reports a setup error if it is missing or the `drivers` table cannot be read.
- `ADMIN_EMAILS` to the comma-separated email address(es) allowed into Admin Dispatch. This is checked by the backend, not by the app UI.
- Drivers apply with a verified Gmail address, full name, phone number, and keke number. New applications are stored in `public.drivers` as unverified and offline until an admin approves them from the Drivers tab. Admins may also register an already-vetted driver directly. `DRIVER_ACCOUNTS` is an optional backend-only mapping for existing Gmail driver accounts.
- `STUDENT_EMAIL_DOMAIN` to the verified student email domain (defaults to `student.babcock.edu.ng`).

Choose **Student**, **Driver**, or **Admin** on the welcome screen, then verify the email code for that account. Students use the configured student email domain and add a phone number. Drivers use Gmail and cannot access driver tools until an admin approves their application. The selected button does not grant permissions: the backend role is authoritative, and role mismatches are rejected and signed out. Student and driver screens use separate APIs and navigation. Each role receives a three-step onboarding guide the first time it signs in on a device.

**To access Admin Dispatch:** put your verified admin email in `ADMIN_EMAILS` in the ignored root `.env`, restart the backend, then select **Admin** and verify that same email. To approve a driver, open the Drivers tab and review applications awaiting review. Applicants can sign in as a driver only after approval. An admin can also register a vetted Gmail driver directly. Student accounts cannot access driver tools, and pending or unapproved drivers are excluded from the ride roster. Never add admin access from the client or expose the backend service-role key.

The backend validates Supabase sessions and resolves roles using the server-side admin allowlist, driver table, and student email domain. It reads and updates each student's row using that user's token and accesses driver records only with the server-only service role. Supabase is the source of truth for student identity/settings and driver status, stats, and applications. The student home greeting uses the first name from `students.full_name`. Rides, tickets, locations added during runtime, and fares are still demo data in memory and reset when the backend restarts.

## 2. Start the Express Backend and Expo together
```bash
npm install --legacy-peer-deps
npm run dev
```

This starts the backend on port `3000` and Expo on its default development port. Do not start Expo on port `3000`; that port is reserved for the backend. The app detects the Expo host's LAN address for backend requests by default.

If testing on a physical phone, the phone and computer must be on the same Wi-Fi network. If auto-detection does not find a reachable host, set `EXPO_PUBLIC_API_BASE_URL` in `.env` to your computer's Wi-Fi IPv4 address, such as `http://192.168.1.25:3000`, then restart Expo. Check that Windows Firewall permits Node.js on private networks.

The backend requires `SUPABASE_SERVICE_ROLE_KEY` and the `public.drivers` table for the driver roster and complete ride flow. If the key is missing or the database is unavailable, the app displays a backend connection warning rather than reporting an unhandled fetch error.
