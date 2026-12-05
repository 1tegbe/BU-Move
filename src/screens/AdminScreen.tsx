import React, { useMemo, useState } from "react";
import {
  Alert,
  Image,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import {
  CheckCircle2,
  Clock,
  LogOut,
  Plus,
  Search,
  ShieldCheck,
} from "lucide-react-native";
import { CampusMap } from "../components/CampusMap";
import { formatClock } from "../config/api";
import { getDriverAvatar } from "../constants/assets";
import { useBuMove } from "../context/BuMoveContext";

type AdminTab = "dispatch" | "drivers" | "locations" | "support";
type RideFilter = "all" | "active" | "completed" | "cancelled";

function isValidPhoneNumber(value: string) {
  const digits = value.replace(/\D/g, "");
  return (
    /^\+?[\d\s().-]{7,20}$/.test(value) &&
    digits.length >= 7 &&
    digits.length <= 15
  );
}

export function AdminScreen() {
  const { state, apiFetch, refreshState, signOut } = useBuMove();
  const { rides, drivers, locations, tickets, fares } = state;

  const [tab, setTab] = useState<AdminTab>("dispatch");
  const [filter, setFilter] = useState<RideFilter>("all");
  const [search, setSearch] = useState("");
  const [pinInputs, setPinInputs] = useState<Record<string, string>>({});

  // Add driver state
  const [driverName, setDriverName] = useState("");
  const [driverEmail, setDriverEmail] = useState("");
  const [plateNumber, setPlateNumber] = useState("");
  const [driverPhone, setDriverPhone] = useState("");
  const [vehicleModel, setVehicleModel] = useState("Keke Shared");

  // Fares & location state
  const [sharedFare, setSharedFare] = useState(String(fares.sharedFare));
  const [privateFare, setPrivateFare] = useState(String(fares.privateFare));
  const [locName, setLocName] = useState("");
  const [locSubtitle, setLocSubtitle] = useState("");

  const activeRides = useMemo(
    () =>
      rides.filter((r) =>
        ["matching", "en_route", "arrived", "in_progress"].includes(r.status),
      ),
    [rides],
  );
  const completedRides = useMemo(
    () => rides.filter((r) => r.status === "completed"),
    [rides],
  );
  const revenue = useMemo(
    () => completedRides.reduce((sum, r) => sum + r.fareNaira, 0),
    [completedRides],
  );

  const filteredRides = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rides.filter((r) => {
      const matchesFilter =
        filter === "all"
          ? true
          : filter === "active"
            ? ["matching", "en_route", "arrived", "in_progress"].includes(
                r.status,
              )
            : r.status === filter;

      const matchesQuery =
        !q ||
        r.receiptCode.toLowerCase().includes(q) ||
        r.studentName.toLowerCase().includes(q) ||
        r.pickupName.toLowerCase().includes(q) ||
        r.dropoffName.toLowerCase().includes(q);

      return matchesFilter && matchesQuery;
    });
  }, [rides, filter, search]);

  const assignDriver = async (rideId: string, driverId: string) => {
    await apiFetch(`/api/rides/${rideId}/assign`, {
      method: "PATCH",
      body: JSON.stringify({ driverId }),
    }).catch(() => {});
    await refreshState();
  };

  const updateRideStatus = async (
    rideId: string,
    status: string,
    requirePin = false,
  ) => {
    const res = await apiFetch(`/api/rides/${rideId}/status`, {
      method: "PATCH",
      body: JSON.stringify({
        status,
        pickupCodeInput: requirePin ? pinInputs[rideId] || "" : undefined,
      }),
    });
    if (!res.ok) {
      const err = await res
        .json()
        .catch(() => ({ error: "PIN verification failed" }));
      Alert.alert("Dispatch Error", err.error || "Could not update trip");
      return;
    }
    await refreshState();
  };

  const addDriver = async () => {
    if (
      driverName.trim().length < 2 ||
      !/^[^\s@]+@gmail\.com$/i.test(driverEmail.trim()) ||
      !isValidPhoneNumber(driverPhone.trim()) ||
      plateNumber.trim().length < 3
    ) {
      Alert.alert(
        "Check driver details",
        "Enter the driver’s full name, Gmail address, valid phone number, and keke number.",
      );
      return;
    }
    try {
      const response = await apiFetch("/api/drivers", {
        method: "POST",
        body: JSON.stringify({
          name: driverName,
          email: driverEmail,
          plateNumber,
          phone: driverPhone,
          vehicleModel,
        }),
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(body.error || "Unable to register this driver.");
      }
      setDriverName("");
      setDriverEmail("");
      setPlateNumber("");
      setDriverPhone("");
      await refreshState();
      Alert.alert(
        "Driver Added",
        "The driver can sign in with this verified Gmail and go online when ready.",
      );
    } catch (error) {
      Alert.alert(
        "Unable to add driver",
        error instanceof Error ? error.message : "Please try again.",
      );
    }
  };

  const approveDriver = async (driverId: string) => {
    try {
      const response = await apiFetch(`/api/drivers/${driverId}`, {
        method: "PATCH",
        body: JSON.stringify({ verified: true }),
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(body.error || "Unable to approve this driver.");
      }
      await refreshState();
      Alert.alert(
        "Driver approved",
        "This driver can now sign in and accept campus trips.",
      );
    } catch (error) {
      Alert.alert(
        "Unable to approve driver",
        error instanceof Error ? error.message : "Please try again.",
      );
    }
  };

  const saveFares = async () => {
    await apiFetch("/api/fares", {
      method: "PATCH",
      body: JSON.stringify({
        sharedFare: Number(sharedFare),
        privateFare: Number(privateFare),
      }),
    }).catch(() => {});
    await refreshState();
    Alert.alert("Saved", "Fixed campus fares updated.");
  };

  const addLocation = async () => {
    if (!locName.trim()) return;
    await apiFetch("/api/locations", {
      method: "POST",
      body: JSON.stringify({
        name: locName,
        subtitle: locSubtitle || "Campus stop",
      }),
    }).catch(() => {});
    setLocName("");
    setLocSubtitle("");
    await refreshState();
  };

  return (
    <SafeAreaView style={styles.page}>
      <View style={styles.adminHeader}>
        <View>
          <Text style={styles.sub}>
            Babcock University Transport Operations
          </Text>
          <Text style={styles.h1}>Admin Dispatch</Text>
        </View>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Sign out"
          style={styles.signOut}
          onPress={() =>
            signOut().catch((error: unknown) =>
              Alert.alert(
                "Unable to sign out",
                error instanceof Error ? error.message : "Please try again.",
              ),
            )
          }
        >
          <LogOut color="#374151" size={16} />
        </TouchableOpacity>
      </View>

      {/* KPI Strip */}
      <View style={{ flexDirection: "row", gap: 8, marginTop: 12 }}>
        <View style={styles.kpiCard}>
          <Text style={styles.kpiLabel}>Active</Text>
          <Text style={styles.kpiValue}>{activeRides.length}</Text>
        </View>
        <View style={styles.kpiCard}>
          <Text style={styles.kpiLabel}>Kekes</Text>
          <Text style={styles.kpiValue}>
            {drivers.filter((d) => d.status !== "offline").length}/
            {drivers.length}
          </Text>
        </View>
        <View style={styles.kpiCard}>
          <Text style={styles.kpiLabel}>Completed</Text>
          <Text style={styles.kpiValue}>{completedRides.length}</Text>
        </View>
        <View style={styles.kpiCard}>
          <Text style={styles.kpiLabel}>Volume</Text>
          <Text style={styles.kpiValue}>₦{revenue.toLocaleString()}</Text>
        </View>
      </View>

      {/* Sub-Tabs */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ maxHeight: 44, marginTop: 12 }}
      >
        <View style={{ flexDirection: "row", gap: 8 }}>
          {[
            { id: "dispatch" as const, label: "Live Dispatch" },
            { id: "drivers" as const, label: `Drivers (${drivers.length})` },
            { id: "locations" as const, label: "Stops & Fares" },
            {
              id: "support" as const,
              label: `Support (${tickets.filter((t) => t.status === "open").length})`,
            },
          ].map((item) => (
            <TouchableOpacity
              key={item.id}
              style={[styles.tabPill, tab === item.id && styles.tabPillActive]}
              onPress={() => setTab(item.id)}
            >
              <Text
                style={[
                  styles.tabText,
                  tab === item.id && { color: "#FFFFFF" },
                ]}
              >
                {item.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </ScrollView>

      <ScrollView style={{ flex: 1, marginTop: 10 }}>
        {tab === "dispatch" && (
          <View>
            <View
              style={{
                height: 200,
                borderRadius: 16,
                overflow: "hidden",
                marginBottom: 12,
              }}
            >
              <CampusMap
                locations={locations}
                pickup={locations[0]}
                dropoff={locations[1]}
                drivers={drivers}
                activeRide={activeRides[0] ?? null}
                mode="admin"
                showAllDrivers
              />
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={{ marginBottom: 10 }}
            >
              <View style={{ flexDirection: "row", gap: 6 }}>
                {(["all", "active", "completed", "cancelled"] as const).map(
                  (f) => (
                    <TouchableOpacity
                      key={f}
                      style={[
                        styles.filterPill,
                        filter === f && styles.tabPillActive,
                      ]}
                      onPress={() => setFilter(f)}
                    >
                      <Text
                        style={[
                          styles.filterText,
                          filter === f && { color: "#FFFFFF" },
                        ]}
                      >
                        {f}
                      </Text>
                    </TouchableOpacity>
                  ),
                )}
              </View>
            </ScrollView>

            <View style={styles.searchBox}>
              <Search color="#6B7280" size={15} />
              <TextInput
                style={{ flex: 1, fontSize: 12 }}
                value={search}
                onChangeText={setSearch}
                placeholder="Search trip, student, hall..."
              />
            </View>

            {filteredRides.map((ride) => (
              <View key={ride.id} style={styles.card}>
                <View style={styles.between}>
                  <Text style={styles.rowTitle}>
                    {ride.receiptCode} · {ride.studentName}
                  </Text>
                  <Text style={styles.badgeText}>
                    {ride.status.replace("_", " ")}
                  </Text>
                </View>
                <Text style={styles.rowSub}>
                  {ride.pickupName} → {ride.dropoffName} · PIN {ride.pickupCode}{" "}
                  · ₦{ride.fareNaira}
                </Text>

                {(ride.status === "en_route" ||
                  ride.status === "in_progress") && (
                  <View
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 4,
                      marginTop: 4,
                    }}
                  >
                    <Clock color="#4B5563" size={12} />
                    <Text style={styles.rowSub}>
                      Timer:{" "}
                      {ride.status === "en_route"
                        ? formatClock(ride.etaSecondsRemaining)
                        : formatClock(ride.tripSecondsRemaining)}
                    </Text>
                  </View>
                )}

                {ride.status === "matching" && (
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    style={{ marginTop: 10 }}
                  >
                    <View style={{ flexDirection: "row", gap: 6 }}>
                      {drivers
                        .filter((d) => d.status !== "offline")
                        .map((d) => (
                          <TouchableOpacity
                            key={d.id}
                            style={styles.btnInline}
                            onPress={() => assignDriver(ride.id, d.id)}
                          >
                            <Text style={styles.btnText}>
                              Dispatch {d.name.split(" ")[0]}
                            </Text>
                          </TouchableOpacity>
                        ))}
                    </View>
                  </ScrollView>
                )}

                {ride.status === "en_route" && (
                  <TouchableOpacity
                    style={styles.btn}
                    onPress={() => updateRideStatus(ride.id, "arrived")}
                  >
                    <Text style={styles.btnText}>Mark Arrived</Text>
                  </TouchableOpacity>
                )}

                {ride.status === "arrived" && (
                  <View style={{ flexDirection: "row", gap: 8, marginTop: 10 }}>
                    <TextInput
                      style={[styles.input, { flex: 1, marginTop: 0 }]}
                      maxLength={4}
                      keyboardType="numeric"
                      value={pinInputs[ride.id] ?? ""}
                      onChangeText={(txt) =>
                        setPinInputs((prev) => ({ ...prev, [ride.id]: txt }))
                      }
                      placeholder={`PIN (${ride.pickupCode})`}
                    />
                    <TouchableOpacity
                      style={[
                        styles.btn,
                        { marginTop: 0, paddingHorizontal: 14 },
                      ]}
                      onPress={() =>
                        updateRideStatus(ride.id, "in_progress", true)
                      }
                    >
                      <Text style={styles.btnText}>Verify & Start</Text>
                    </TouchableOpacity>
                  </View>
                )}

                {ride.status === "in_progress" && (
                  <TouchableOpacity
                    style={[styles.btn, { backgroundColor: "#047857" }]}
                    onPress={() => updateRideStatus(ride.id, "completed")}
                  >
                    <Text style={styles.btnText}>Complete Trip</Text>
                  </TouchableOpacity>
                )}

                {ride.status !== "completed" && ride.status !== "cancelled" && (
                  <TouchableOpacity
                    style={{ marginTop: 8, alignItems: "flex-end" }}
                    onPress={() => updateRideStatus(ride.id, "cancelled")}
                  >
                    <Text
                      style={{
                        fontSize: 11,
                        color: "#DC2626",
                        fontWeight: "600",
                      }}
                    >
                      Cancel Ride
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
            ))}
          </View>
        )}

        {tab === "drivers" && (
          <View>
            <Text style={styles.rowTitle}>Applications awaiting review</Text>
            {drivers.filter((drv) => !drv.verified).length === 0 ? (
              <View style={styles.card}>
                <Text style={styles.rowSub}>
                  No pending driver applications.
                </Text>
              </View>
            ) : (
              drivers
                .filter((drv) => !drv.verified)
                .map((drv) => (
                  <View key={drv.id} style={[styles.card, styles.pendingCard]}>
                    <View style={styles.between}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.rowTitle}>{drv.name}</Text>
                        <Text style={styles.rowSub}>{drv.email}</Text>
                        <Text style={styles.rowSub}>
                          {drv.phone} · {drv.plateNumber}
                        </Text>
                      </View>
                      <View style={styles.pendingBadge}>
                        <Clock color="#92400E" size={13} />
                        <Text style={styles.pendingBadgeText}>Pending</Text>
                      </View>
                    </View>
                    <TouchableOpacity
                      accessibilityRole="button"
                      style={[styles.btn, styles.approveButton]}
                      onPress={() => approveDriver(drv.id)}
                    >
                      <View
                        style={{
                          flexDirection: "row",
                          alignItems: "center",
                          gap: 6,
                        }}
                      >
                        <CheckCircle2 color="#FFFFFF" size={15} />
                        <Text style={styles.btnText}>Approve driver</Text>
                      </View>
                    </TouchableOpacity>
                  </View>
                ))
            )}

            <Text style={[styles.rowTitle, { marginTop: 12, marginBottom: 8 }]}>
              Approved drivers
            </Text>
            {drivers
              .filter((drv) => drv.verified)
              .map((drv) => (
                <View key={drv.id} style={styles.card}>
                  <View style={styles.between}>
                    <View
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        gap: 10,
                      }}
                    >
                      <Image
                        source={getDriverAvatar(drv.id)}
                        style={styles.driverAvatar}
                      />
                      <View>
                        <View
                          style={{
                            flexDirection: "row",
                            alignItems: "center",
                            gap: 5,
                          }}
                        >
                          <Text style={styles.rowTitle}>{drv.name}</Text>
                          {drv.verified && (
                            <ShieldCheck color="#047857" size={14} />
                          )}
                        </View>
                        <Text style={styles.rowSub}>
                          {drv.plateNumber} · {drv.vehicleModel} · ★{" "}
                          {drv.rating}
                        </Text>
                      </View>
                    </View>
                    <TouchableOpacity
                      style={styles.statusTag}
                      onPress={async () => {
                        await apiFetch(`/api/drivers/${drv.id}`, {
                          method: "PATCH",
                          body: JSON.stringify({
                            status:
                              drv.status === "offline" ? "online" : "offline",
                          }),
                        });
                        refreshState();
                      }}
                    >
                      <Text
                        style={{
                          fontSize: 11,
                          fontWeight: "700",
                          textTransform: "capitalize",
                        }}
                      >
                        {drv.status}
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ))}

            <View style={[styles.card, { marginTop: 14 }]}>
              <Text style={styles.rowTitle}>Register Campus Driver</Text>
              <TextInput
                style={styles.input}
                value={driverName}
                onChangeText={setDriverName}
                placeholder="Full Name (e.g. Ibrahim Musa)"
              />
              <TextInput
                style={styles.input}
                value={driverEmail}
                onChangeText={setDriverEmail}
                placeholder="Driver's Gmail address"
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
              />
              <TextInput
                style={styles.input}
                value={plateNumber}
                onChangeText={setPlateNumber}
                placeholder="Plate / Keke ID (e.g. BU K-042)"
              />
              <TextInput
                style={styles.input}
                value={driverPhone}
                onChangeText={setDriverPhone}
                placeholder="Phone Number"
              />
              <View style={{ flexDirection: "row", gap: 8, marginTop: 10 }}>
                {["Keke Shared", "Keke Private (with load)"].map((tier) => (
                  <TouchableOpacity
                    key={tier}
                    style={[
                      styles.tabPill,
                      vehicleModel === tier && styles.tabPillActive,
                    ]}
                    onPress={() => setVehicleModel(tier)}
                  >
                    <Text
                      style={[
                        styles.tabText,
                        vehicleModel === tier && { color: "#FFFFFF" },
                      ]}
                    >
                      {tier}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
              <TouchableOpacity style={styles.btn} onPress={addDriver}>
                <View
                  style={{ flexDirection: "row", alignItems: "center", gap: 6 }}
                >
                  <Plus color="#FFFFFF" size={14} />
                  <Text style={styles.btnText}>Register approved driver</Text>
                </View>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {tab === "locations" && (
          <View>
            <View style={styles.card}>
              <Text style={styles.rowTitle}>Fixed Campus Fares (NGN)</Text>
              <View style={{ flexDirection: "row", gap: 8 }}>
                <TextInput
                  style={[styles.input, { flex: 1 }]}
                  value={sharedFare}
                  onChangeText={setSharedFare}
                  keyboardType="numeric"
                  placeholder="Shared ₦"
                />
                <TextInput
                  style={[styles.input, { flex: 1 }]}
                  value={privateFare}
                  onChangeText={setPrivateFare}
                  keyboardType="numeric"
                  placeholder="Private ₦"
                />
              </View>
              <TouchableOpacity style={styles.btn} onPress={saveFares}>
                <Text style={styles.btnText}>Update Campus Fares</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.card}>
              <Text style={styles.rowTitle}>Add Campus Stop</Text>
              <TextInput
                style={styles.input}
                value={locName}
                onChangeText={setLocName}
                placeholder="Building / Hall name"
              />
              <TextInput
                style={styles.input}
                value={locSubtitle}
                onChangeText={setLocSubtitle}
                placeholder="Entrance detail"
              />
              <TouchableOpacity style={styles.btn} onPress={addLocation}>
                <Text style={styles.btnText}>Add Stop to Map</Text>
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              style={[
                styles.btn,
                {
                  backgroundColor: "#FFFFFF",
                  borderWidth: 1,
                  borderColor: "#0A0A0A",
                  marginBottom: 10,
                },
              ]}
              onPress={async () => {
                await apiFetch("/api/campus/sync-places", { method: "POST" });
                await refreshState();
                Alert.alert(
                  "Synced",
                  "Babcock University places synced from Google Places.",
                );
              }}
            >
              <Text style={[styles.btnText, { color: "#0A0A0A" }]}>
                Sync Google Places
              </Text>
            </TouchableOpacity>

            {locations.map((loc) => (
              <View key={loc.id} style={styles.card}>
                <Text style={styles.rowTitle}>{loc.name}</Text>
                <Text style={styles.rowSub}>
                  {loc.subtitle} · {loc.lat.toFixed(4)}, {loc.lng.toFixed(4)}
                </Text>
              </View>
            ))}
          </View>
        )}

        {tab === "support" && (
          <View>
            {tickets.map((t) => (
              <View key={t.id} style={styles.card}>
                <View style={styles.between}>
                  <Text style={styles.rowTitle}>
                    {t.studentName} · {t.tripCode}
                  </Text>
                  <TouchableOpacity
                    onPress={async () => {
                      await apiFetch(`/api/tickets/${t.id}`, {
                        method: "PATCH",
                        body: JSON.stringify({
                          status: t.status === "open" ? "resolved" : "open",
                        }),
                      });
                      refreshState();
                    }}
                  >
                    <View
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        gap: 4,
                      }}
                    >
                      <CheckCircle2
                        color={t.status === "resolved" ? "#047857" : "#6B7280"}
                        size={14}
                      />
                      <Text style={{ fontSize: 11, fontWeight: "700" }}>
                        {t.status === "resolved" ? "Resolved" : "Resolve"}
                      </Text>
                    </View>
                  </TouchableOpacity>
                </View>
                <Text style={styles.rowSub}>{t.message}</Text>
              </View>
            ))}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: "#FFFFFF", padding: 16 },
  adminHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  signOut: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#F3F4F6",
    alignItems: "center",
    justifyContent: "center",
  },
  h1: { fontSize: 22, fontWeight: "700", color: "#0A0A0A" },
  sub: { fontSize: 11, color: "#6B7280" },
  kpiCard: {
    flex: 1,
    backgroundColor: "#F9FAFB",
    borderWidth: 1,
    borderColor: "#E5E7EB",
    borderRadius: 14,
    padding: 10,
  },
  kpiLabel: { fontSize: 10, color: "#6B7280" },
  kpiValue: { fontSize: 15, fontWeight: "700", color: "#0A0A0A", marginTop: 2 },
  tabPill: {
    borderWidth: 1,
    borderColor: "#E5E7EB",
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  tabPillActive: { backgroundColor: "#0A0A0A", borderColor: "#0A0A0A" },
  tabText: { fontSize: 11, fontWeight: "600", color: "#374151" },
  filterPill: {
    borderWidth: 1,
    borderColor: "#E5E7EB",
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  filterText: {
    fontSize: 11,
    fontWeight: "600",
    textTransform: "capitalize",
    color: "#374151",
  },
  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 8,
  },
  card: {
    backgroundColor: "#F9FAFB",
    borderWidth: 1,
    borderColor: "#E5E7EB",
    borderRadius: 14,
    padding: 12,
    marginBottom: 8,
  },
  pendingCard: { backgroundColor: "#FFFBEB", borderColor: "#FDE68A" },
  pendingBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 10,
    backgroundColor: "#FEF3C7",
  },
  pendingBadgeText: { color: "#92400E", fontSize: 10, fontWeight: "700" },
  between: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  rowTitle: { fontSize: 13, fontWeight: "700", color: "#0A0A0A" },
  rowSub: { fontSize: 11, color: "#6B7280", marginTop: 2 },
  badgeText: {
    fontSize: 11,
    fontWeight: "700",
    textTransform: "capitalize",
    color: "#0A0A0A",
  },
  driverAvatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "#E5E7EB",
  },
  statusTag: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#D1D5DB",
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  input: {
    marginTop: 8,
    borderWidth: 1,
    borderColor: "#D1D5DB",
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    backgroundColor: "#FFFFFF",
    fontSize: 12,
  },
  btn: {
    marginTop: 10,
    backgroundColor: "#123B73",
    borderRadius: 10,
    paddingVertical: 11,
    alignItems: "center",
  },
  approveButton: { backgroundColor: "#1D4ED8" },
  btnInline: {
    backgroundColor: "#0A0A0A",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  btnText: { color: "#FFFFFF", fontSize: 12, fontWeight: "700" },
});
