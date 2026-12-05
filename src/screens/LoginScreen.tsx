import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  ImageBackground,
  KeyboardAvoidingView,
  Platform,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import {
  ArrowRight,
  BusFront,
  LockKeyhole,
  Mail,
  Phone,
  ShieldCheck,
  UserRound,
} from "lucide-react-native";
import { KEKE_IMAGE } from "../constants/assets";
import { useBuMove } from "../context/BuMoveContext";
import type { AccountRole } from "../context/BuMoveContext";

function isValidPhoneNumber(value: string) {
  const digits = value.replace(/\D/g, "");
  return (
    /^\+?[\d\s().-]{7,20}$/.test(value) &&
    digits.length >= 7 &&
    digits.length <= 15
  );
}

export function LoginScreen({ navigation, route }: any) {
  const requestedRole = route?.params?.expectedRole;
  const expectedRole: AccountRole =
    requestedRole === "driver" || requestedRole === "admin"
      ? requestedRole
      : "student";
  const {
    sendSignInCode,
    verifySignInCode,
    signOut,
    clearAuthError,
    hasActiveSession,
    authError,
  } = useBuMove();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [plateNumber, setPlateNumber] = useState("");
  const [code, setCode] = useState("");
  const [codeSent, setCodeSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const previousRole = useRef(expectedRole);

  useEffect(() => {
    const roleChanged = previousRole.current !== expectedRole;
    if (!roleChanged) return;
    previousRole.current = expectedRole;
    setFullName("");
    setEmail("");
    setPhone("");
    setPlateNumber("");
    setCode("");
    setCodeSent(false);
    setError("");
    setNotice("");
    clearAuthError();
    if (hasActiveSession) {
      signOut().catch((reason: unknown) => {
        setError(
          reason instanceof Error
            ? reason.message
            : "Unable to clear the previous session.",
        );
      });
    }
  }, [clearAuthError, expectedRole, hasActiveSession, signOut]);

  const requestCode = async () => {
    const normalizedEmail = email.trim().toLowerCase();
    const normalizedName = fullName.trim().replace(/\s+/g, " ");
    if (normalizedName.length < 2) {
      setError("Enter your full name to continue.");
      return;
    }
    if (!normalizedEmail || !normalizedEmail.includes("@")) {
      setError("Enter a valid university email address.");
      return;
    }
    if (
      expectedRole === "driver" &&
      !/^[^\s@]+@gmail\.com$/i.test(normalizedEmail)
    ) {
      setError("Driver accounts must use a regular Gmail address.");
      return;
    }
    if (expectedRole !== "admin" && !isValidPhoneNumber(phone.trim())) {
      setError("Enter a valid phone number.");
      return;
    }
    if (expectedRole === "driver" && plateNumber.trim().length < 3) {
      setError("Enter your keke number or plate ID.");
      return;
    }

    setBusy(true);
    setError("");
    setNotice("");
    try {
      await sendSignInCode(normalizedEmail, normalizedName, phone.trim());
      setFullName(normalizedName);
      setEmail(normalizedEmail);
      setCodeSent(true);
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Unable to send a sign-in code.",
      );
    } finally {
      setBusy(false);
    }
  };

  const confirmCode = async () => {
    if (code.trim().length !== 8) {
      setError("Enter the 8-digit code from your email.");
      return;
    }

    setBusy(true);
    setError("");
    try {
      const result = await verifySignInCode(
        email,
        code.trim(),
        fullName,
        expectedRole,
        phone.trim(),
        plateNumber.trim(),
      );
      if (result === "application_submitted" || result === "pending_approval") {
        setCodeSent(false);
        setCode("");
        setNotice(
          result === "application_submitted"
            ? "Your driver application was submitted. An admin must approve it before you can access driver tools."
            : "Your driver application is awaiting admin approval. You can sign in as a driver after it is approved.",
        );
      }
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "That code could not be verified.",
      );
      setCodeSent(false);
      setCode("");
    } finally {
      setBusy(false);
    }
  };

  const restartSignIn = async () => {
    setBusy(true);
    setError("");
    try {
      await signOut();
      setCodeSent(false);
      setCode("");
      setNotice("");
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : "Unable to sign out.",
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.brandRow}>
            <View style={styles.brandIcon}>
              <BusFront color="#FFFFFF" size={19} />
            </View>
            <Text style={styles.brand}>BU Move</Text>
            <Text style={styles.campus}>BABCOCK UNIVERSITY</Text>
          </View>

          <ImageBackground
            source={KEKE_IMAGE}
            resizeMode="cover"
            style={styles.hero}
            imageStyle={styles.heroImage}
          >
            <View style={styles.heroOverlay} />
            <View style={styles.heroContent}>
              <View style={styles.heroMark}>
                <BusFront color="#FFFFFF" size={30} />
              </View>
              <Text style={styles.heroTitle}>
                Your campus.{"\n"}Your next ride.
              </Text>
              <Text style={styles.heroText}>
                Safe, simple keke rides from your hall to wherever campus takes
                you.
              </Text>
              <View style={styles.heroFoot}>
                <View style={styles.heroDot} />
                <Text style={styles.heroFootText}>
                  Made for life at Babcock
                </Text>
              </View>
            </View>
          </ImageBackground>

          <View style={styles.form}>
            <Text style={styles.eyebrow}>
              {codeSent
                ? "CHECK YOUR INBOX"
                : `${expectedRole.toUpperCase()} ACCOUNT`}
            </Text>
            <Text style={styles.title}>
              {codeSent ? "Enter your sign-in code" : "Sign in with your email"}
            </Text>
            <Text style={styles.subtitle}>
              {codeSent
                ? `We sent an 8-digit code to ${email}.`
                : expectedRole === "driver"
                  ? "Apply or sign in with your Gmail. New driver applications need admin approval."
                  : expectedRole === "student"
                    ? "Use your university student email and add a phone number for ride updates."
                    : "Use the verified email listed in the backend admin allowlist."}
            </Text>

            {hasActiveSession && !busy ? (
              <>
                <View style={[styles.inputWrap, styles.sessionNotice]}>
                  <ShieldCheck color="#B42318" size={18} />
                  <Text style={styles.sessionText}>
                    This saved session could not be connected to an account.
                    Sign out before choosing another account type.
                  </Text>
                </View>
                <TouchableOpacity
                  accessibilityRole="button"
                  style={[
                    styles.button,
                    styles.signOutButton,
                    busy && styles.buttonBusy,
                  ]}
                  onPress={restartSignIn}
                  disabled={busy}
                >
                  {busy ? (
                    <ActivityIndicator color="#FFFFFF" />
                  ) : (
                    <>
                      <Text style={styles.buttonText}>
                        Sign out and choose account
                      </Text>
                    </>
                  )}
                </TouchableOpacity>
              </>
            ) : codeSent ? (
              <>
                <View style={styles.inputWrap}>
                  <LockKeyhole color="#6B7280" size={17} />
                  <TextInput
                    style={styles.input}
                    value={code}
                    onChangeText={setCode}
                    placeholder="8-digit code"
                    placeholderTextColor="#9CA3AF"
                    keyboardType="number-pad"
                    maxLength={8}
                    autoComplete="one-time-code"
                    accessibilityLabel="Email sign-in code"
                  />
                </View>
                <TouchableOpacity
                  accessibilityRole="button"
                  style={[styles.button, busy && styles.buttonBusy]}
                  onPress={confirmCode}
                  disabled={busy}
                >
                  {busy ? (
                    <ActivityIndicator color="#FFFFFF" />
                  ) : (
                    <>
                      <Text style={styles.buttonText}>Verify and continue</Text>
                      <ArrowRight color="#FFFFFF" size={17} />
                    </>
                  )}
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.textButton}
                  onPress={() => {
                    setCodeSent(false);
                    setCode("");
                    setError("");
                  }}
                >
                  <Text style={styles.textButtonLabel}>
                    Use a different email
                  </Text>
                </TouchableOpacity>
              </>
            ) : (
              <>
                <View style={styles.inputWrap}>
                  <UserRound color="#6B7280" size={17} />
                  <TextInput
                    style={styles.input}
                    value={fullName}
                    onChangeText={setFullName}
                    placeholder="Your full name"
                    placeholderTextColor="#9CA3AF"
                    autoCapitalize="words"
                    autoComplete="name"
                    accessibilityLabel="Full name"
                  />
                </View>
                <View style={styles.inputWrap}>
                  <Mail color="#6B7280" size={17} />
                  <TextInput
                    style={styles.input}
                    value={email}
                    onChangeText={setEmail}
                    placeholder={
                      expectedRole === "driver"
                        ? "you@gmail.com"
                        : expectedRole === "admin"
                          ? "admin email"
                          : "you@university.edu"
                    }
                    placeholderTextColor="#9CA3AF"
                    keyboardType="email-address"
                    autoCapitalize="none"
                    autoCorrect={false}
                    autoComplete="email"
                    accessibilityLabel="University email"
                  />
                </View>
                {expectedRole === "driver" ? (
                  <View style={styles.inputWrap}>
                    <BusFront color="#6B7280" size={17} />
                    <TextInput
                      style={styles.input}
                      value={plateNumber}
                      onChangeText={setPlateNumber}
                      placeholder="Keke number / plate ID"
                      placeholderTextColor="#9CA3AF"
                      autoCapitalize="characters"
                      accessibilityLabel="Keke number or plate ID"
                    />
                  </View>
                ) : null}
                {expectedRole !== "admin" ? (
                  <View style={styles.inputWrap}>
                    <Phone color="#6B7280" size={17} />
                    <TextInput
                      style={styles.input}
                      value={phone}
                      onChangeText={setPhone}
                      placeholder="Phone number"
                      placeholderTextColor="#9CA3AF"
                      keyboardType="phone-pad"
                      autoComplete="tel"
                      accessibilityLabel="Phone number"
                    />
                  </View>
                ) : null}
                <TouchableOpacity
                  accessibilityRole="button"
                  style={[styles.button, busy && styles.buttonBusy]}
                  onPress={requestCode}
                  disabled={busy}
                >
                  {busy ? (
                    <ActivityIndicator color="#FFFFFF" />
                  ) : (
                    <>
                      <Text style={styles.buttonText}>
                        {expectedRole === "driver"
                          ? "Continue as driver"
                          : "Continue with email"}
                      </Text>
                      <ArrowRight color="#FFFFFF" size={17} />
                    </>
                  )}
                </TouchableOpacity>
              </>
            )}

            {error || authError ? (
              <Text style={styles.error}>{error || authError}</Text>
            ) : null}
            {notice ? (
              <View style={styles.notice}>
                <ShieldCheck color="#1D4ED8" size={17} />
                <Text style={styles.noticeText}>{notice}</Text>
              </View>
            ) : null}
            {!hasActiveSession ? (
              <TouchableOpacity
                style={styles.textButton}
                onPress={() => navigation.navigate("Welcome")}
                disabled={busy}
              >
                <Text style={styles.textButtonLabel}>Back to account type</Text>
              </TouchableOpacity>
            ) : null}
            <View style={styles.privacy}>
              <ShieldCheck color="#6B7280" size={14} />
              <Text style={styles.privacyText}>
                Your account and ride details stay private.
              </Text>
            </View>
            <Text style={styles.terms}>
              By continuing, you agree to BU Move&apos;s Terms of Service and
              Privacy Policy.
            </Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#FFFFFF" },
  flex: { flex: 1 },
  content: { flexGrow: 1, paddingBottom: 22 },
  brandRow: {
    height: 58,
    paddingHorizontal: 20,
    flexDirection: "row",
    alignItems: "center",
    borderBottomWidth: 1,
    borderBottomColor: "#F1F1F1",
  },
  brandIcon: {
    width: 28,
    height: 28,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#123B73",
    marginRight: 9,
  },
  brand: { fontSize: 16, fontWeight: "700", color: "#111111" },
  campus: {
    marginLeft: "auto",
    fontSize: 8,
    letterSpacing: 1.15,
    color: "#737373",
  },
  hero: {
    minHeight: 236,
    margin: 16,
    marginBottom: 0,
    padding: 22,
    borderRadius: 21,
    justifyContent: "center",
    overflow: "hidden",
  },
  heroImage: { borderRadius: 21 },
  heroOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: "rgba(7, 18, 42, 0.72)",
  },
  heroContent: { padding: 22 },
  heroMark: {
    width: 54,
    height: 54,
    borderRadius: 17,
    backgroundColor: "#1D4ED8",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 15,
  },
  heroTitle: {
    fontSize: 29,
    lineHeight: 34,
    fontWeight: "800",
    color: "#FFFFFF",
    letterSpacing: -0.5,
  },
  heroText: {
    marginTop: 9,
    maxWidth: 270,
    color: "#D1D1D1",
    fontSize: 12,
    lineHeight: 18,
  },
  heroFoot: { flexDirection: "row", alignItems: "center", marginTop: 17 },
  heroDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: "#60A5FA",
    marginRight: 7,
  },
  heroFootText: { color: "#F5F5F5", fontSize: 10, fontWeight: "600" },
  form: { paddingHorizontal: 22, paddingTop: 27 },
  eyebrow: {
    fontSize: 9,
    fontWeight: "700",
    letterSpacing: 1.2,
    color: "#737373",
  },
  title: { marginTop: 7, fontSize: 21, fontWeight: "800", color: "#111111" },
  subtitle: { marginTop: 6, color: "#737373", fontSize: 12, lineHeight: 18 },
  inputWrap: {
    minHeight: 50,
    marginTop: 17,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: "#EFF6FF",
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  input: { flex: 1, paddingVertical: 13, fontSize: 13, color: "#111111" },
  button: {
    minHeight: 50,
    marginTop: 12,
    paddingHorizontal: 16,
    borderRadius: 12,
    backgroundColor: "#123B73",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },
  buttonBusy: { opacity: 0.75 },
  buttonText: { color: "#FFFFFF", fontSize: 13, fontWeight: "700" },
  textButton: { alignSelf: "center", marginTop: 13, padding: 5 },
  textButtonLabel: { color: "#525252", fontSize: 12, fontWeight: "600" },
  sessionNotice: {
    backgroundColor: "#FEF3F2",
    borderWidth: 1,
    borderColor: "#FECDCA",
  },
  signOutButton: { backgroundColor: "#475467" },
  notice: {
    marginTop: 12,
    padding: 12,
    borderRadius: 12,
    backgroundColor: "#EFF6FF",
    borderWidth: 1,
    borderColor: "#BFDBFE",
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
  },
  noticeText: { flex: 1, color: "#1E3A8A", fontSize: 12, lineHeight: 18 },
  sessionText: { flex: 1, color: "#912018", fontSize: 12, lineHeight: 18 },
  error: {
    marginTop: 11,
    color: "#B42318",
    fontSize: 12,
    lineHeight: 17,
    textAlign: "center",
  },
  privacy: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    marginTop: 21,
  },
  privacyText: { color: "#525252", fontSize: 10, fontWeight: "600" },
  terms: {
    marginTop: 9,
    paddingHorizontal: 12,
    color: "#8A8A8A",
    fontSize: 9,
    lineHeight: 14,
    textAlign: "center",
  },
});
