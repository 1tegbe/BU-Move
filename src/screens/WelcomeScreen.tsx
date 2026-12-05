import React, { useState } from "react";
import {
  ImageBackground,
  SafeAreaView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  BusFront,
  ShieldCheck,
  UserRound,
} from "lucide-react-native";
import { KEKE_IMAGE } from "../constants/assets";
import type { AccountRole } from "../context/BuMoveContext";

const onboarding = {
  student: {
    label: "STUDENT",
    title: "Book a campus ride",
    description:
      "Set your pickup and destination, choose a shared or private keke, and request your ride.",
    icon: BookOpen,
    steps: [
      [
        "Choose your route",
        "Pick a campus location or use your current pickup point.",
      ],
      [
        "Request your keke",
        "Review the fare and choose a shared or private ride.",
      ],
      [
        "Meet your verified driver",
        "Check the trip details and share your four-digit pickup code only when you meet.",
      ],
    ],
  },
  driver: {
    label: "DRIVER",
    title: "Take campus trips",
    description:
      "Apply with a Gmail address, then manage campus trips after admin approval.",
    icon: BusFront,
    steps: [
      [
        "Apply with your details",
        "Use Gmail and provide your full name, phone, and keke number. Admin approval is required before driver access.",
      ],
      [
        "Manage your availability",
        "After approval, go online when you are ready to receive requests and review each trip before accepting.",
      ],
      [
        "Verify before departure",
        "Enter the student’s four-digit pickup code before starting the trip.",
      ],
    ],
  },
  admin: {
    label: "ADMIN",
    title: "Manage campus dispatch",
    description:
      "Monitor rides, maintain the driver fleet, and keep campus operations up to date.",
    icon: ShieldCheck,
    steps: [
      ["Monitor dispatch", "Review active, completed, and cancelled rides."],
      [
        "Manage the fleet",
        "Review driver applications and approve verified drivers before they can accept trips.",
      ],
      [
        "Maintain campus settings",
        "Update campus stops, fares, and support tickets.",
      ],
    ],
  },
} satisfies Record<
  AccountRole,
  {
    label: string;
    title: string;
    description: string;
    icon: typeof BookOpen;
    steps: [string, string][];
  }
>;

export function WelcomeScreen({ navigation }: any) {
  const chooseRole = (expectedRole: AccountRole) => {
    navigation.navigate("SignIn", { expectedRole });
  };

  return (
    <SafeAreaView style={styles.welcomeSafe}>
      <ImageBackground
        source={KEKE_IMAGE}
        resizeMode="cover"
        style={styles.background}
      >
        <View style={styles.scrim} />
        <View style={styles.welcomeContent}>
          <View style={styles.brandRow}>
            <View style={styles.brandMark}>
              <BusFront color="#ffffff" size={20} />
            </View>
            <View>
              <Text style={styles.brandName}>BU Move</Text>
              <Text style={styles.brandCampus}>BABCOCK UNIVERSITY</Text>
            </View>
          </View>

          <View style={styles.welcomeCopy}>
            <View style={styles.liveTag}>
              <View style={styles.liveDot} />
              <Text style={styles.liveTagText}>CAMPUS RIDES, MADE SIMPLE</Text>
            </View>
            <Text style={styles.welcomeTitle}>
              Your next ride{"\n"}starts here.
            </Text>
            <Text style={styles.welcomeDescription}>
              Safe, convenient keke rides for the Babcock community.
            </Text>
          </View>

          <View style={styles.roleChoices}>
            <Text style={styles.rolePrompt}>CHOOSE YOUR ACCOUNT</Text>
            <TouchableOpacity
              accessibilityRole="button"
              style={styles.studentButton}
              onPress={() => chooseRole("student")}
            >
              <View style={styles.roleIconLight}>
                <UserRound color="#FFFFFF" size={18} />
              </View>
              <View style={styles.roleCopy}>
                <Text style={styles.studentTitle}>Student</Text>
                <Text style={styles.studentSubtitle}>
                  Book a ride across campus
                </Text>
              </View>
              <ArrowRight color="#000000" size={19} />
            </TouchableOpacity>

            <TouchableOpacity
              accessibilityRole="button"
              style={styles.driverButton}
              onPress={() => chooseRole("driver")}
            >
              <View style={styles.roleIconDark}>
                <BusFront color="#FFFFFF" size={18} />
              </View>
              <View style={styles.roleCopy}>
                <Text style={styles.driverTitle}>Driver</Text>
                <Text style={styles.driverSubtitle}>
                  Manage trips and availability
                </Text>
              </View>
              <ArrowRight color="#FFFFFF" size={19} />
            </TouchableOpacity>

            <TouchableOpacity
              accessibilityRole="button"
              style={styles.adminButton}
              onPress={() => chooseRole("admin")}
            >
              <ShieldCheck color="#E5E7EB" size={15} />
              <Text style={styles.adminText}>Admin</Text>
            </TouchableOpacity>
            <Text style={styles.accessNote}>
              Your verified email determines which account you can access.
            </Text>
          </View>
        </View>
      </ImageBackground>
    </SafeAreaView>
  );
}

export function OnboardingScreen({
  role,
  onComplete,
}: {
  role: AccountRole;
  onComplete: () => void;
}) {
  const [step, setStep] = useState(0);
  const guide = onboarding[role];
  const StepIcon = guide.icon;
  const lastStep = step === guide.steps.length - 1;
  const [stepTitle, stepDescription] = guide.steps[step];

  return (
    <SafeAreaView style={styles.onboardingSafe}>
      <View style={styles.onboardingPage}>
        <View style={styles.onboardingHeader}>
          <View style={styles.onboardingMark}>
            <BusFront color="#FFFFFF" size={19} />
          </View>
          <Text style={styles.onboardingBrand}>BU Move</Text>
          <Text style={styles.onboardingRole}>{guide.label} GUIDE</Text>
        </View>

        <View style={styles.onboardingBody}>
          <View style={styles.onboardingIcon}>
            <StepIcon color="#FFFFFF" size={31} />
          </View>
          <Text style={styles.onboardingEyebrow}>
            STEP {step + 1} OF {guide.steps.length}
          </Text>
          <Text style={styles.onboardingTitle}>
            {step === 0 ? guide.title : stepTitle}
          </Text>
          <Text style={styles.onboardingDescription}>
            {step === 0 ? guide.description : stepDescription}
          </Text>
          {step === 0 ? (
            <View style={styles.firstStepCard}>
              <Text style={styles.firstStepTitle}>{stepTitle}</Text>
              <Text style={styles.firstStepText}>{stepDescription}</Text>
            </View>
          ) : null}
        </View>

        <View style={styles.onboardingFooter}>
          <View style={styles.progressRow}>
            {guide.steps.map((_, index) => (
              <View
                key={index}
                style={[
                  styles.progressDot,
                  index === step && styles.progressDotActive,
                ]}
              />
            ))}
          </View>
          <View style={styles.onboardingActions}>
            {step > 0 ? (
              <TouchableOpacity
                accessibilityRole="button"
                style={styles.backStep}
                onPress={() => setStep((current) => current - 1)}
              >
                <ArrowLeft color="#374151" size={18} />
              </TouchableOpacity>
            ) : null}
            <TouchableOpacity
              accessibilityRole="button"
              style={styles.continueButton}
              onPress={() =>
                lastStep ? onComplete() : setStep((current) => current + 1)
              }
            >
              <Text style={styles.continueText}>
                {lastStep ? "Get started" : "Continue"}
              </Text>
              <ArrowRight color="#FFFFFF" size={18} />
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  welcomeSafe: { flex: 1, backgroundColor: "#07162E" },
  background: { flex: 1, justifyContent: "center" },
  scrim: {
    ...StyleSheet.absoluteFill,
    backgroundColor: "rgba(5, 15, 35, 0.78)",
  },
  welcomeContent: {
    flex: 1,
    justifyContent: "space-between",
    paddingHorizontal: 24,
    paddingTop: 16,
    paddingBottom: 18,
  },
  brandRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginTop: 40,
  },
  brandMark: {
    width: 38,
    height: 38,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#2e0fdf",
  },
  brandName: {
    color: "#FFFFFF",
    fontSize: 17,
    fontWeight: "800",
    letterSpacing: -0.3,
  },
  brandCampus: {
    marginTop: 2,
    color: "#D1D5DB",
    fontSize: 8,
    letterSpacing: 1.5,
  },
  welcomeCopy: { marginTop: 34, marginBottom: 20 },
  liveTag: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 24,
    backgroundColor: "rgba(255,255,255,0.12)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.18)",
  },
  liveDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: "#1a0bec" },
  liveTagText: {
    color: "#F3F4F6",
    fontSize: 9,
    fontWeight: "700",
    letterSpacing: 1.1,
  },
  welcomeTitle: {
    marginTop: 20,
    color: "#FFFFFF",
    fontSize: 42,
    lineHeight: 47,
    fontWeight: "800",
    letterSpacing: -1.5,
  },
  welcomeDescription: {
    marginTop: 11,
    maxWidth: 310,
    color: "#E5E7EB",
    fontSize: 14,
    lineHeight: 21,
  },
  roleChoices: { gap: 10 },
  rolePrompt: {
    marginBottom: 2,
    color: "#D1D5DB",
    fontSize: 9,
    fontWeight: "700",
    letterSpacing: 1.35,
  },
  studentButton: {
    minHeight: 70,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 13,
    borderRadius: 17,
    backgroundColor: "#FFFFFF",
  },
  roleIconLight: {
    width: 41,
    height: 41,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 13,
    backgroundColor: "#123B73",
  },
  roleCopy: { flex: 1 },
  studentTitle: { color: "#101612", fontSize: 15, fontWeight: "800" },
  studentSubtitle: { marginTop: 3, color: "#626B63", fontSize: 11 },
  driverButton: {
    minHeight: 70,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 13,
    borderRadius: 17,
    backgroundColor: "rgba(12, 29, 57, 0.75)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.28)",
  },
  roleIconDark: {
    width: 41,
    height: 41,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 13,
    backgroundColor: "rgba(255,255,255,0.16)",
  },
  driverTitle: { color: "#FFFFFF", fontSize: 15, fontWeight: "800" },
  driverSubtitle: { marginTop: 3, color: "#D1D5DB", fontSize: 11 },
  adminButton: {
    alignSelf: "center",
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    padding: 8,
  },
  adminText: { color: "#E5E7EB", fontSize: 11, fontWeight: "700" },
  accessNote: {
    color: "#D1D5DB",
    fontSize: 10,
    lineHeight: 15,
    textAlign: "center",
  },
  onboardingSafe: { flex: 1, backgroundColor: "#EFF6FF" },
  onboardingPage: {
    flex: 1,
    paddingHorizontal: 24,
    paddingTop: 16,
    paddingBottom: 22,
  },
  onboardingHeader: { flexDirection: "row", alignItems: "center", gap: 9 },
  onboardingMark: {
    width: 34,
    height: 34,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#123B73",
  },
  onboardingBrand: { color: "#172B4D", fontSize: 15, fontWeight: "800" },
  onboardingRole: {
    marginLeft: "auto",
    color: "#52647D",
    fontSize: 9,
    fontWeight: "700",
    letterSpacing: 1.1,
  },
  onboardingBody: { flex: 1, justifyContent: "center", paddingBottom: 28 },
  onboardingIcon: {
    width: 64,
    height: 64,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 20,
    backgroundColor: "#1D4ED8",
    marginBottom: 28,
  },
  onboardingEyebrow: {
    color: "#1D4ED8",
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1.3,
  },
  onboardingTitle: {
    marginTop: 11,
    color: "#172B4D",
    fontSize: 31,
    lineHeight: 37,
    fontWeight: "800",
    letterSpacing: -0.8,
  },
  onboardingDescription: {
    marginTop: 12,
    color: "#52647D",
    fontSize: 14,
    lineHeight: 22,
  },
  firstStepCard: {
    marginTop: 25,
    padding: 17,
    borderRadius: 16,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#DBEAFE",
  },
  firstStepTitle: { color: "#172B4D", fontSize: 14, fontWeight: "800" },
  firstStepText: {
    marginTop: 6,
    color: "#52647D",
    fontSize: 12,
    lineHeight: 18,
  },
  onboardingFooter: { gap: 18 },
  progressRow: { flexDirection: "row", justifyContent: "center", gap: 7 },
  progressDot: {
    width: 6,
    height: 6,
    borderRadius: 4,
    backgroundColor: "#D3D9D0",
  },
  progressDotActive: { width: 21, backgroundColor: "#1D4ED8" },
  onboardingActions: { flexDirection: "row", gap: 10 },
  backStep: {
    width: 52,
    height: 52,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 15,
    backgroundColor: "#DBEAFE",
  },
  continueButton: {
    flex: 1,
    height: 52,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 9,
    borderRadius: 15,
    backgroundColor: "#123B73",
  },
  continueText: { color: "#FFFFFF", fontSize: 13, fontWeight: "800" },
});
