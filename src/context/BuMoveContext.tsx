import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { API_BASE_URL, FALLBACK_STATE, fetchWithTimeout } from "../config/api";
import { supabase } from "../config/supabase";
import type { AppStatePayload } from "../types/bumove";
import type { Session } from "@supabase/supabase-js";

export type AccountRole = "student" | "driver" | "admin";

export interface AuthIdentity {
  userId: string;
  email: string;
  fullName: string;
  phone: string;
  role: AccountRole;
  driverId: string | null;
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
  apiFetch: (path: string, options?: RequestInit) => Promise<Response>;
  sendSignInCode: (
    email: string,
    fullName: string,
    phone: string,
  ) => Promise<void>;
  verifySignInCode: (
    email: string,
    code: string,
    fullName: string,
    expectedRole: AccountRole,
    phone: string,
    plateNumber: string,
  ) => Promise<"signed_in" | "application_submitted" | "pending_approval">;
  retryBackendConnection: () => Promise<void>;
  signOut: () => Promise<void>;
}

const BuMoveContext = createContext<BuMoveContextValue | null>(null);

interface LoadedAccount {
  identity: AuthIdentity;
}

class AccountRoleMismatchError extends Error {}

function isAccountRole(role: unknown): role is AccountRole {
  return role === "student" || role === "driver" || role === "admin";
}

async function loadIdentityForSession(
  session: Session,
  fullName: string,
  expectedRole?: AccountRole,
): Promise<LoadedAccount> {
  const headers = { Authorization: `Bearer ${session.access_token}` };
  const identityResponse = await fetchWithTimeout(
    `${API_BASE_URL}/api/auth/me`,
    { headers },
    12000,
  );
  const identityBody = await identityResponse.json().catch(() => ({}));
  if (!identityResponse.ok) {
    throw new Error(
      identityBody.error || "Unable to verify your BU Move account.",
    );
  }
  if (!isAccountRole(identityBody.role)) {
    throw new Error("The backend returned an invalid account role.");
  }
  const identity = identityBody as AuthIdentity;
  if (expectedRole && identity.role !== expectedRole) {
    throw new AccountRoleMismatchError(
      `This email is registered as a ${identity.role} account. Choose the ${identity.role} sign-in option.`,
    );
  }
  return { identity };
}

async function hydrateAccount(
  session: Session,
  identity: AuthIdentity,
  fullName: string,
  phone: string,
): Promise<AppStatePayload> {
  const headers = { Authorization: `Bearer ${session.access_token}` };
  if (identity.role === "student") {
    const profileResponse = await fetchWithTimeout(
      `${API_BASE_URL}/api/student/ensure`,
      {
        method: "POST",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName:
            fullName || identity.fullName || identity.email.split("@")[0],
          phone: phone || identity.phone,
        }),
      },
    );
    const profileBody = await profileResponse.json().catch(() => ({}));
    if (!profileResponse.ok) {
      throw new Error(
        profileBody.error || "Unable to load your profile from Supabase.",
      );
    }
  }

  const stateResponse = await fetchWithTimeout(`${API_BASE_URL}/api/state`, {
    headers,
  });
  const stateBody = await stateResponse.json().catch(() => ({}));
  if (!stateResponse.ok) {
    throw new Error(stateBody.error || "Unable to load your account data.");
  }
  return stateBody as AppStatePayload;
}

async function submitDriverApplication(
  session: Session,
  fullName: string,
  phone: string,
  plateNumber: string,
): Promise<void> {
  const response = await fetchWithTimeout(
    `${API_BASE_URL}/api/driver-applications`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${session.access_token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        fullName,
        email: session.user.email,
        phone,
        plateNumber,
      }),
    },
  );
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(body.error || "Unable to submit your driver application.");
  }
}

export function BuMoveProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AppStatePayload>(FALLBACK_STATE);
  const [backendConnected, setBackendConnected] = useState(false);
  const [backendError, setBackendError] = useState("");
  const [session, setSession] = useState<Session | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [accountReady, setAccountReady] = useState(false);
  const [identity, setIdentity] = useState<AuthIdentity | null>(null);
  const [authError, setAuthError] = useState("");
  const [activeRideId, setActiveRideId] = useState<string | null>(null);
  const [pickupId, setPickupId] = useState("mandela-hall");
  const [dropoffId, setDropoffId] = useState("university-library");
  const verifyingSignIn = useRef(false);
  const requestedRole = useRef<AccountRole | null>(null);

  const completeSession = useCallback(
    async (
      activeSession: Session,
      fullName: string,
      phone: string,
      expectedRole?: AccountRole,
    ) => {
      const { identity: accountIdentity } = await loadIdentityForSession(
        activeSession,
        fullName,
        expectedRole,
      );
      const accountState = await hydrateAccount(
        activeSession,
        accountIdentity,
        fullName,
        phone || accountIdentity.phone,
      );
      setState(accountState);
      setIdentity(accountIdentity);
      setBackendConnected(true);
      setBackendError("");
      setAuthError("");
      setAccountReady(true);

      return accountIdentity;
    },
    [],
  );

  useEffect(() => {
    if (!supabase) {
      setAuthReady(true);
      setAccountReady(true);
      setAuthError(
        "Sign-in is not configured. Add the Supabase app settings and restart Expo.",
      );
      return;
    }

    let active = true;
    const sessionTimeout = setTimeout(() => {
      if (!active) return;
      setAuthError(
        "Supabase session restore timed out. Check your connection and try again.",
      );
      setAuthReady(true);
      setAccountReady(true);
    }, 10000);
    supabase.auth
      .getSession()
      .then(({ data, error }) => {
        if (!active) return;
        clearTimeout(sessionTimeout);
        if (error) setAuthError(error.message);
        setSession(data.session);
        setAccountReady(!data.session);
        setAuthReady(true);
      })
      .catch((error: unknown) => {
        if (!active) return;
        clearTimeout(sessionTimeout);
        setAuthError(
          error instanceof Error
            ? error.message
            : "Unable to restore your sign-in.",
        );
        setAccountReady(true);
        setAuthReady(true);
      });

    const { data } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
    });
    return () => {
      active = false;
      clearTimeout(sessionTimeout);
      data.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!authReady) return;
    if (verifyingSignIn.current) return;
    if (!session) {
      setIdentity(null);
      setState(FALLBACK_STATE);
      setBackendConnected(false);
      setBackendError("");
      setAccountReady(true);
      return;
    }
    if (identity?.userId === session.user.id) {
      setAccountReady(true);
      return;
    }

    let active = true;
    setAccountReady(false);
    completeSession(
      session,
      String(session.user.user_metadata?.full_name || ""),
      String(session.user.user_metadata?.phone || ""),
    )
      .then(() => {
        if (!active) return;
        setAuthError("");
      })
      .catch((error: unknown) => {
        if (!active) return;
        setIdentity(null);
        setBackendConnected(false);
        setAuthError(
          error instanceof Error
            ? error.message
            : "Unable to verify your account.",
        );
        setAccountReady(true);
      });

    return () => {
      active = false;
    };
  }, [authReady, completeSession, identity?.userId, session]);

  const apiFetch = useCallback(
    async (path: string, options?: RequestInit) => {
      const headers = new Headers(options?.headers);
      headers.set("Content-Type", "application/json");
      if (session?.access_token)
        headers.set("Authorization", `Bearer ${session.access_token}`);
      const response = await fetchWithTimeout(`${API_BASE_URL}${path}`, {
        ...options,
        headers,
      });
      if (response.status === 401) {
        setAuthError("Your sign-in has expired. Please sign in again.");
        if (supabase) await supabase.auth.signOut();
      }
      return response;
    },
    [session],
  );

  const refreshState = useCallback(async () => {
    if (!identity) return;
    try {
      const res = await apiFetch("/api/state");
      const body = await res.json().catch(() => ({}));
      if (!res.ok)
        throw new Error(body.error || "Unable to load account data.");
      setState(body as AppStatePayload);
      setBackendConnected(true);
      setBackendError("");
    } catch (error) {
      setBackendConnected(false);
      setBackendError(
        error instanceof Error
          ? error.message
          : "Could not refresh data from the backend. Check the backend connection and retry.",
      );
    }
  }, [apiFetch, identity]);

  useEffect(() => {
    if (!identity) return;
    refreshState();
    const timer = setInterval(refreshState, 3000);
    return () => clearInterval(timer);
  }, [identity, refreshState]);

  const sendSignInCode = useCallback(
    async (email: string, fullName: string, phone: string) => {
      if (!supabase)
        throw new Error(
          "Sign-in is not configured. Add the Supabase app settings and restart Expo.",
        );
      setAuthError("");
      const { error } = await supabase.auth.signInWithOtp({
        email,
        options: { data: { full_name: fullName, phone } },
      });
      if (error) throw error;
    },
    [],
  );

  const verifySignInCode = useCallback(
    async (
      email: string,
      code: string,
      fullName: string,
      expectedRole: AccountRole,
      phone: string,
      plateNumber: string,
    ): Promise<"signed_in" | "application_submitted" | "pending_approval"> => {
      if (!supabase)
        throw new Error(
          "Sign-in is not configured. Add the Supabase app settings and restart Expo.",
        );
      verifyingSignIn.current = true;
      requestedRole.current = expectedRole;
      setAuthError("");
      let verifiedSession: Session | null = null;
      try {
        const { data, error } = await supabase.auth.verifyOtp({
          email,
          token: code,
          type: "email",
        });
        if (error) throw error;
        if (!data.session)
          throw new Error("Supabase did not return an active sign-in session.");
        verifiedSession = data.session;
        setSession(data.session);
        const account = await completeSession(
          data.session,
          fullName,
          phone,
          expectedRole,
        );
        setIdentity(account);
        setAccountReady(true);
        setAuthError("");
        return "signed_in";
      } catch (error) {
        setIdentity(null);
        setBackendConnected(false);
        setAuthError(
          error instanceof Error
            ? error.message
            : "Unable to complete sign-in.",
        );
        if (
          expectedRole === "driver" &&
          verifiedSession &&
          error instanceof Error &&
          error.message === "This email is not authorized for BU Move."
        ) {
          try {
            await submitDriverApplication(
              verifiedSession,
              fullName,
              phone,
              plateNumber,
            );
            const { error: signOutError } = await supabase.auth.signOut();
            if (signOutError) throw signOutError;
            requestedRole.current = null;
            setAccountReady(true);
            setAuthError("");
            return "application_submitted";
          } catch (applicationError) {
            const message =
              applicationError instanceof Error
                ? applicationError.message
                : "Unable to submit your driver application.";
            let finalMessage = message;
            try {
              const { error: signOutError } = await supabase.auth.signOut();
              if (signOutError) throw signOutError;
              requestedRole.current = null;
            } catch (signOutError) {
              const signOutMessage =
                signOutError instanceof Error
                  ? signOutError.message
                  : "Sign out failed.";
              finalMessage = `${message} ${signOutMessage}`;
            }
            setAccountReady(true);
            setAuthError(finalMessage);
            throw new Error(finalMessage);
          }
        }
        if (
          expectedRole === "driver" &&
          verifiedSession &&
          error instanceof Error &&
          error.message === "Your driver application is pending admin approval."
        ) {
          const { error: signOutError } = await supabase.auth.signOut();
          if (signOutError) throw signOutError;
          requestedRole.current = null;
          setAccountReady(true);
          setAuthError("");
          return "pending_approval";
        }
        if (verifiedSession) {
          try {
            const { error: signOutError } = await supabase.auth.signOut();
            if (signOutError) throw signOutError;
            requestedRole.current = null;
          } catch (signOutError) {
            const signOutMessage =
              signOutError instanceof Error
                ? signOutError.message
                : "Sign out failed.";
            const errorMessage =
              error instanceof Error
                ? error.message
                : "Unable to complete sign-in.";
            setAuthError(`${errorMessage} ${signOutMessage}`);
          }
        }
        setAccountReady(true);
        throw error;
      } finally {
        verifyingSignIn.current = false;
        setAccountReady(true);
      }
    },
    [completeSession],
  );

  const retryBackendConnection = useCallback(async () => {
    if (!session)
      throw new Error("Verify your email code before reconnecting.");
    setAuthError("");
    try {
      const account = await completeSession(
        session,
        String(session.user.user_metadata?.full_name || ""),
        String(session.user.user_metadata?.phone || ""),
        requestedRole.current || undefined,
      );
      setIdentity(account);
      setAuthError("");
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Unable to connect to the BU Move backend.";
      setAuthError(message);
      if (error instanceof AccountRoleMismatchError && supabase) {
        try {
          const { error: signOutError } = await supabase.auth.signOut();
          if (signOutError) throw signOutError;
          requestedRole.current = null;
        } catch (signOutError) {
          const signOutMessage =
            signOutError instanceof Error
              ? signOutError.message
              : "Sign out failed.";
          setAuthError(`${message} ${signOutMessage}`);
        }
      }
      throw error;
    }
  }, [completeSession, session]);

  const signOut = useCallback(async () => {
    if (!supabase) return;
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
    requestedRole.current = null;
    setAuthError("");
    setAccountReady(true);
  }, []);

  const clearAuthError = useCallback(() => setAuthError(""), []);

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
        hasActiveSession: Boolean(session),
        activeRideId,
        setActiveRideId,
        pickupId,
        setPickupId,
        dropoffId,
        setDropoffId,
        refreshState,
        apiFetch,
        sendSignInCode,
        verifySignInCode,
        retryBackendConnection,
        signOut,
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
