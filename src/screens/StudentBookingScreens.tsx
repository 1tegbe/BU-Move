import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Animated,
  Image,
  Modal,
  SafeAreaView,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import * as Location from "expo-location";
import {
  ArrowLeft,
  ArrowRight,
  Banknote,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Download,
  GraduationCap,
  HelpCircle,
  Home,
  Info,
  MapPin,
  MessageSquare,
  Phone,
  Plus,
  RefreshCw,
  Search,
  Share2,
  ShieldCheck,
  Star,
  User,
  X,
} from "lucide-react-native";
import { CampusMap } from "../components/CampusMap";
import { calculateTripMetrics, formatClock } from "../config/api";
import { getDriverAvatar, KEKE_IMAGE } from "../constants/assets";
import { useBuMove } from "../context/BuMoveContext";
import type {
  CampusLocation,
  PaymentMethod,
  Ride,
  RideType,
} from "../types/bumove";

export function HomeScreen({ navigation }: any) {
  const {
    state,
    backendError,
    retryBackendConnection,
    pickupId,
    setPickupId,
    setDropoffId,
    refreshState,
    apiFetch,
    activeRideId,
    setActiveRideId,
  } = useBuMove();
  const { locations, profile } = state;
  const firstName = profile.name.trim().split(/\s+/)[0] || "there";

  const [showPickupModal, setShowPickupModal] = useState(false);
  const [showSavePlaceModal, setShowSavePlaceModal] = useState(false);
  const [newPlaceLabel, setNewPlaceLabel] = useState("");
  const [newPlaceLocId, setNewPlaceLocId] = useState("school-of-computing");
  const [locating, setLocating] = useState(false);
  const [retryingBackend, setRetryingBackend] = useState(false);

  const pickup = useMemo(
    () => locations.find((l) => l.id === pickupId) ?? locations[0],
    [locations, pickupId],
  );

  useEffect(() => {
    const active = state.rides.find(
      (r) =>
        (activeRideId ? r.id === activeRideId : true) &&
        ["matching", "en_route", "arrived", "in_progress"].includes(r.status),
    );
    if (active && !activeRideId) {
      setActiveRideId(active.id);
    }
  }, [state.rides, activeRideId, setActiveRideId]);

  const handleSaveGps = async (lat: number, lng: number) => {
    try {
      const res = await apiFetch("/api/locations/gps", {
        method: "POST",
        body: JSON.stringify({ lat, lng, label: "My Live GPS Location" }),
      });
      if (res.ok) {
        const location: CampusLocation = await res.json();
        await refreshState();
        setPickupId(location.id);
        Alert.alert(
          "GPS Locked",
          `Coordinates: ${lat.toFixed(4)}, ${lng.toFixed(4)}`,
        );
      }
    } catch {
      Alert.alert("GPS Coordinates", `${lat.toFixed(4)}, ${lng.toFixed(4)}`);
    }
  };

  const handleUseMyGps = async () => {
    setLocating(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        Alert.alert(
          "Permission needed",
          "Enable location permission to use live GPS.",
        );
        return;
      }
      const pos = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High,
      });
      await handleSaveGps(
        Number(pos.coords.latitude.toFixed(6)),
        Number(pos.coords.longitude.toFixed(6)),
      );
    } finally {
      setLocating(false);
    }
  };

  const handleSavePlace = async () => {
    const loc = locations.find((l) => l.id === newPlaceLocId);
    if (!loc || !newPlaceLabel.trim()) return;
    const updatedPlaces = [
      ...profile.savedPlaces,
      {
        id: `sp-${Date.now()}`,
        label: newPlaceLabel.trim(),
        locationId: loc.id,
        locationName: loc.name,
        subtitle: loc.subtitle.split("·")[0].trim(),
        icon: "pin" as const,
      },
    ];
    await apiFetch("/api/student", {
      method: "PATCH",
      body: JSON.stringify({ savedPlaces: updatedPlaces }),
    }).catch(() => {});
    setNewPlaceLabel("");
    setShowSavePlaceModal(false);
    await refreshState();
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.mapHalf}>
        <CampusMap
          locations={locations}
          pickup={pickup}
          mode="home"
          onUseGpsCoordinates={handleSaveGps}
          topLeftOverlay={
            <View style={styles.brandPill}>
              <Text style={styles.brandText}>BU Move</Text>
            </View>
          }
          topRightOverlay={
            <TouchableOpacity
              style={styles.circleBtn}
              onPress={() => navigation.navigate("ProfileTab")}
            >
              <User color="#0A0A0A" size={18} />
            </TouchableOpacity>
          }
        />
      </View>

      <ScrollView
        style={styles.sheet}
        contentContainerStyle={{ paddingBottom: 24 }}
      >
        <View style={styles.handleBar} />
        {backendError ? (
          <View style={styles.backendNotice}>
            <View style={{ flex: 1 }}>
              <Text style={styles.backendNoticeTitle}>
                You&apos;re signed in
              </Text>
              <Text style={styles.backendNoticeText}>{backendError}</Text>
            </View>
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="Retry backend connection"
              style={styles.backendRetry}
              disabled={retryingBackend}
              onPress={async () => {
                setRetryingBackend(true);
                try {
                  await retryBackendConnection();
                } catch {
                  // The connection error is shown in this banner.
                } finally {
                  setRetryingBackend(false);
                }
              }}
            >
              {retryingBackend ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <RefreshCw size={15} color="#FFFFFF" />
              )}
            </TouchableOpacity>
          </View>
        ) : null}
        <Text style={styles.h1}>Welcome, {firstName}</Text>
        <Text style={styles.sub}>
          Let&apos;s get you around campus · {pickup?.lat.toFixed(4)},{" "}
          {pickup?.lng.toFixed(4)}
        </Text>

        <View style={styles.pickupRow}>
          <TouchableOpacity
            style={styles.pickupPickerBtn}
            onPress={() => setShowPickupModal(true)}
          >
            <MapPin color="#6B7280" size={15} />
            <Text style={styles.pickupLabel} numberOfLines={1}>
              Pickup · {pickup?.name}
            </Text>
            <ChevronDown color="#6B7280" size={15} />
          </TouchableOpacity>

          <TouchableOpacity onPress={handleUseMyGps} disabled={locating}>
            <Text style={styles.gpsLink}>
              {locating ? "Locating..." : "Use my GPS"}
            </Text>
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          style={styles.searchTrigger}
          onPress={() => navigation.navigate("PlanRide")}
          activeOpacity={0.85}
        >
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <Search color="#111827" size={18} />
            <Text style={styles.searchPlaceholder}>Where are you going?</Text>
          </View>
          <ArrowRight color="#6B7280" size={18} />
        </TouchableOpacity>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={{ marginTop: 12 }}
          contentContainerStyle={{ gap: 8 }}
        >
          {profile.savedPlaces.map((place) => (
            <TouchableOpacity
              key={place.id}
              style={styles.chip}
              onPress={() => {
                if (place.locationId === pickupId) {
                  navigation.navigate("PlanRide");
                } else {
                  setDropoffId(place.locationId);
                  navigation.navigate("ChooseRide");
                }
              }}
            >
              {place.icon === "home" ? (
                <Home color="#4B5563" size={13} />
              ) : (
                <BookOpen color="#4B5563" size={13} />
              )}
              <Text style={styles.chipText}>{place.label}</Text>
            </TouchableOpacity>
          ))}

          <TouchableOpacity
            style={styles.chip}
            onPress={() => setShowSavePlaceModal(true)}
          >
            <Plus color="#4B5563" size={13} />
            <Text style={styles.chipText}>Save place</Text>
          </TouchableOpacity>
        </ScrollView>

        <TouchableOpacity
          style={styles.recentCard}
          onPress={() => {
            setDropoffId("university-library");
            navigation.navigate("ChooseRide");
          }}
        >
          <View style={styles.recentIcon}>
            <Clock color="#4B5563" size={16} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.rowTitle}>Babcock University Library</Text>
            <Text style={styles.rowSub}>Main entrance · 1.8 km away</Text>
          </View>
          <ChevronRight color="#9CA3AF" size={18} />
        </TouchableOpacity>

        <View style={styles.safetyBar}>
          <ShieldCheck color="#374151" size={16} />
          <Text style={styles.safetyText}>
            Campus-only rides. Verified drivers.
          </Text>
        </View>
      </ScrollView>

      {/* Pickup Selector Modal */}
      <Modal visible={showPickupModal} animationType="slide" transparent>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.h2}>Choose pickup point</Text>
              <TouchableOpacity onPress={() => setShowPickupModal(false)}>
                <X color="#0A0A0A" size={20} />
              </TouchableOpacity>
            </View>
            <ScrollView style={{ maxHeight: 340 }}>
              {locations.map((loc) => (
                <TouchableOpacity
                  key={loc.id}
                  style={styles.listRow}
                  onPress={() => {
                    setPickupId(loc.id);
                    setShowPickupModal(false);
                  }}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={styles.rowTitle}>{loc.name}</Text>
                    <Text style={styles.rowSub}>
                      {loc.lat.toFixed(4)}, {loc.lng.toFixed(4)}
                    </Text>
                  </View>
                  {loc.id === pickupId && <Check color="#0A0A0A" size={18} />}
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Save Place Modal */}
      <Modal visible={showSavePlaceModal} animationType="slide" transparent>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.h2}>Save campus place</Text>
              <TouchableOpacity onPress={() => setShowSavePlaceModal(false)}>
                <X color="#0A0A0A" size={20} />
              </TouchableOpacity>
            </View>
            <TextInput
              style={styles.modalInput}
              value={newPlaceLabel}
              onChangeText={setNewPlaceLabel}
              placeholder="Label (e.g. Faculty, Chapel, Cafeteria)"
            />
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={{ marginTop: 10 }}
            >
              <View style={{ flexDirection: "row", gap: 8 }}>
                {locations.map((l) => (
                  <TouchableOpacity
                    key={l.id}
                    style={[
                      styles.chip,
                      newPlaceLocId === l.id && {
                        backgroundColor: "#0A0A0A",
                        borderColor: "#0A0A0A",
                      },
                    ]}
                    onPress={() => setNewPlaceLocId(l.id)}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        newPlaceLocId === l.id && { color: "#FFFFFF" },
                      ]}
                    >
                      {l.shortName}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </ScrollView>
            <TouchableOpacity
              style={styles.primaryBtn}
              onPress={handleSavePlace}
            >
              <Text style={styles.primaryBtnText}>Save place</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

export function PlanRideScreen({ navigation }: any) {
  const { state, pickupId, setDropoffId, apiFetch } = useBuMove();
  const [query, setQuery] = useState("");
  const [googlePlaces, setGooglePlaces] = useState<CampusLocation[]>([]);
  const [searching, setSearching] = useState(false);

  const pickup =
    state.locations.find((l) => l.id === pickupId) ?? state.locations[0];

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) {
      setGooglePlaces([]);
      return;
    }
    let cancelled = false;
    setSearching(true);
    const t = setTimeout(async () => {
      try {
        const res = await apiFetch(
          `/api/places/search?q=${encodeURIComponent(q)}`,
        );
        const data = await res.json();
        if (!cancelled && Array.isArray(data.places)) {
          setGooglePlaces(data.places);
        }
      } catch {
        // Keep local campus stops
      } finally {
        if (!cancelled) setSearching(false);
      }
    }, 350);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [query, apiFetch]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const local = state.locations.filter(
      (l) =>
        l.id !== pickupId &&
        (!q ||
          l.name.toLowerCase().includes(q) ||
          l.subtitle.toLowerCase().includes(q) ||
          l.zone.toLowerCase().includes(q)),
    );
    const seen = new Set(local.map((l) => l.name.toLowerCase()));
    const extra = googlePlaces.filter((g) => !seen.has(g.name.toLowerCase()));
    return [...local, ...extra];
  }, [state.locations, googlePlaces, pickupId, query]);

  return (
    <SafeAreaView style={styles.page}>
      <View style={styles.topRow}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.backBtn}
        >
          <ArrowLeft color="#0A0A0A" size={20} />
        </TouchableOpacity>
        <Text style={styles.h2}>Plan your ride</Text>
      </View>

      <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
        <GraduationCap color="#374151" size={16} />
        <Text style={styles.sub}>Babcock University · Ilishan-Remo</Text>
      </View>

      <View style={styles.pickupBox}>
        <View style={styles.pickupDot} />
        <Text style={styles.pickupBoxText}>{pickup?.name}</Text>
      </View>

      <View style={styles.searchInputWrap}>
        <Search color="#374151" size={16} />
        <TextInput
          style={styles.searchInput}
          value={query}
          onChangeText={setQuery}
          placeholder="Search library, hall, faculty..."
          autoFocus
        />
        {query.length > 0 && (
          <TouchableOpacity onPress={() => setQuery("")}>
            <X color="#6B7280" size={16} />
          </TouchableOpacity>
        )}
      </View>

      <View style={styles.sectionHeader}>
        <Text style={styles.sectionCaps}>BABCOCK CAMPUS & GOOGLE PLACES</Text>
        <Text style={styles.rowSub}>
          {searching ? "Searching..." : `${results.length} results`}
        </Text>
      </View>

      <ScrollView style={{ flex: 1 }}>
        {results.map((loc, index) => (
          <TouchableOpacity
            key={loc.id}
            style={styles.listRow}
            onPress={() => {
              setDropoffId(loc.id);
              navigation.navigate("ChooseRide", { customDropoff: loc });
            }}
          >
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 12,
                flex: 1,
              }}
            >
              <View
                style={[
                  styles.pinSquare,
                  index === 0 && { backgroundColor: "#0A0A0A" },
                ]}
              >
                <MapPin color={index === 0 ? "#FFFFFF" : "#0A0A0A"} size={16} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.rowTitle}>{loc.name}</Text>
                <Text style={styles.rowSub} numberOfLines={1}>
                  {loc.subtitle}
                </Text>
                <Text style={styles.coordsSmall}>
                  {loc.lat.toFixed(4)}, {loc.lng.toFixed(4)}
                  {loc.placeId ? " · Google Places" : ""}
                </Text>
              </View>
            </View>
            <Text style={styles.rowSub}>
              {loc.distanceFromMandelaKm || 1.2} km
            </Text>
          </TouchableOpacity>
        ))}

        <TouchableOpacity
          style={styles.mapPickerLink}
          onPress={() => navigation.navigate("MapPicker")}
        >
          <Text style={styles.rowTitle}>Choose location on map</Text>
          <ChevronRight color="#9CA3AF" size={18} />
        </TouchableOpacity>
      </ScrollView>

      <View style={styles.safetyBar}>
        <Info color="#6B7280" size={16} />
        <Text style={[styles.safetyText, { flex: 1 }]}>
          Rides stay within campus. Select an entrance or a known pickup point.
        </Text>
      </View>
    </SafeAreaView>
  );
}

export function MapPickerScreen({ navigation }: any) {
  const { state, pickupId, dropoffId, setDropoffId } = useBuMove();
  const pickup =
    state.locations.find((l) => l.id === pickupId) ?? state.locations[0];
  const dropoff =
    state.locations.find((l) => l.id === dropoffId) ?? state.locations[1];

  return (
    <SafeAreaView style={styles.container}>
      <View style={{ flex: 1 }}>
        <CampusMap
          locations={state.locations}
          pickup={pickup}
          dropoff={dropoff}
          mode="picker"
          onSelectLocation={(loc) => {
            if (loc.id !== pickupId) setDropoffId(loc.id);
          }}
          topLeftOverlay={
            <TouchableOpacity
              style={styles.circleBtn}
              onPress={() => navigation.goBack()}
            >
              <ArrowLeft color="#0A0A0A" size={18} />
            </TouchableOpacity>
          }
          topCenterOverlay={
            <View style={styles.brandPill}>
              <Text style={{ fontSize: 11, fontWeight: "700" }}>
                Tap a Babcock campus pin
              </Text>
            </View>
          }
        />
      </View>

      <View style={styles.pickerFooter}>
        <Text style={styles.rowSub}>Selected destination</Text>
        <Text style={styles.h2}>{dropoff?.name}</Text>
        <Text style={styles.rowSub}>
          {dropoff?.subtitle} · {dropoff?.lat.toFixed(4)},{" "}
          {dropoff?.lng.toFixed(4)}
        </Text>
        <TouchableOpacity
          style={styles.primaryBtn}
          onPress={() => navigation.navigate("ChooseRide")}
        >
          <Text style={styles.primaryBtnText}>Confirm destination</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

export function ChooseRideScreen({ navigation, route }: any) {
  const { state, pickupId, dropoffId, backendError, refreshState } =
    useBuMove();
  const [rideType, setRideType] = useState<RideType>("shared");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(
    state.profile.preferredPayment,
  );
  const [retryingBackend, setRetryingBackend] = useState(false);

  const customDropoff: CampusLocation | undefined =
    route?.params?.customDropoff;
  const pickup =
    state.locations.find((l) => l.id === pickupId) ?? state.locations[0];
  const dropoff =
    customDropoff ??
    state.locations.find((l) => l.id === dropoffId) ??
    state.locations[1];
  const metrics = calculateTripMetrics(pickup, dropoff);

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.mapHalf}>
        <CampusMap
          locations={state.locations}
          pickup={pickup}
          dropoff={dropoff}
          mode="route"
          topLeftOverlay={
            <TouchableOpacity
              style={styles.circleBtn}
              onPress={() => navigation.goBack()}
            >
              <ArrowLeft color="#0A0A0A" size={18} />
            </TouchableOpacity>
          }
        />
      </View>

      <ScrollView
        style={styles.sheet}
        contentContainerStyle={{ paddingBottom: 24 }}
      >
        <View style={styles.handleBar} />
        <View style={styles.between}>
          <Text style={styles.h2}>Choose your ride</Text>
          <View style={styles.badge}>
            <Text style={styles.badgeText}>
              {metrics.km} km · {metrics.min} min
            </Text>
          </View>
        </View>
        <Text style={styles.sub}>To {dropoff?.name}</Text>
        {backendError ? (
          <View style={styles.backendNotice}>
            <View style={{ flex: 1 }}>
              <Text style={styles.backendNoticeTitle}>Backend unavailable</Text>
              <Text style={styles.backendNoticeText}>{backendError}</Text>
            </View>
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="Retry backend connection"
              style={styles.backendRetry}
              disabled={retryingBackend}
              onPress={async () => {
                setRetryingBackend(true);
                try {
                  await refreshState();
                } finally {
                  setRetryingBackend(false);
                }
              }}
            >
              {retryingBackend ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <RefreshCw size={15} color="#FFFFFF" />
              )}
            </TouchableOpacity>
          </View>
        ) : null}

        <TouchableOpacity
          style={[
            styles.optionCard,
            rideType === "shared" && styles.optionActive,
          ]}
          onPress={() => setRideType("shared")}
        >
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
            <Image
              source={KEKE_IMAGE}
              style={styles.kekeImg}
              resizeMode="contain"
            />
            <View>
              <Text style={styles.rowTitle}>Keke Shared</Text>
              <Text style={styles.rowSub}>3 seats · Pay for your seat</Text>
              <Text style={styles.etaSmall}>2 min away</Text>
            </View>
          </View>
          <View style={{ alignItems: "flex-end" }}>
            <Text style={styles.fare}>₦{state.fares.sharedFare}</Text>
            <Text style={styles.rowSub}>1 student</Text>
          </View>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.optionCard,
            rideType === "private" && styles.optionActive,
          ]}
          onPress={() => setRideType("private")}
        >
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
            <Image
              source={KEKE_IMAGE}
              style={styles.kekeImg}
              resizeMode="contain"
            />
            <View>
              <Text style={styles.rowTitle}>Keke Private</Text>
              <Text style={styles.rowSub}>Entire keke · Up to 3 riders</Text>
              <Text style={styles.etaSmall}>4 min away</Text>
            </View>
          </View>
          <View style={{ alignItems: "flex-end" }}>
            <Text style={styles.fare}>₦{state.fares.privateFare}</Text>
            <Text style={styles.rowSub}>per trip</Text>
          </View>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.paymentRow}
          onPress={() =>
            setPaymentMethod((p) => (p === "Cash" ? "Campus Wallet" : "Cash"))
          }
        >
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <Banknote color="#374151" size={16} />
            <Text style={styles.rowTitle}>{paymentMethod}</Text>
          </View>
          <Text style={styles.rowSub}>
            {paymentMethod === "Cash"
              ? "Pay after your ride ›"
              : "Instant BU Wallet ›"}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.primaryBtn}
          onPress={() =>
            navigation.navigate("ReviewRide", {
              pickup,
              dropoff,
              rideType,
              paymentMethod,
              fare:
                rideType === "private"
                  ? state.fares.privateFare
                  : state.fares.sharedFare,
              estimatedMinutes: metrics.min,
            })
          }
        >
          <Text style={styles.primaryBtnText}>
            Choose {rideType === "shared" ? "Keke Shared" : "Keke Private"}
          </Text>
        </TouchableOpacity>
        <Text style={[styles.rowSub, { textAlign: "center", marginTop: 8 }]}>
          Fixed campus fare. No surge pricing.
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

export function ReviewRideScreen({ navigation, route }: any) {
  const { state, apiFetch, refreshState, setActiveRideId } = useBuMove();
  const {
    pickup,
    dropoff,
    rideType,
    paymentMethod: initialPayment,
    fare,
    estimatedMinutes,
  } = route.params;

  const [paymentMethod, setPaymentMethod] =
    useState<PaymentMethod>(initialPayment);
  const [driverNote, setDriverNote] = useState("");
  const [showNoteInput, setShowNoteInput] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleConfirm = async () => {
    setSubmitting(true);
    try {
      const res = await apiFetch("/api/rides", {
        method: "POST",
        body: JSON.stringify({
          pickupId: pickup.id,
          dropoffId: dropoff.id,
          dropoffPlace: dropoff,
          rideType,
          paymentMethod,
          driverNote,
        }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(
          body.error || `The server rejected the ride request (${res.status}).`,
        );
      }

      const created = body as Ride;
      setActiveRideId(created.id);
      await refreshState();
      navigation.replace("FindingKeke", {
        rideId: created.id,
        pickup,
        dropoff,
      });
    } catch (error) {
      Alert.alert(
        "Ride request failed",
        error instanceof Error
          ? error.message
          : "Unable to contact the BU Move backend.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.page}>
      <ScrollView>
        <View style={styles.topRow}>
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            style={styles.backBtn}
          >
            <ArrowLeft color="#0A0A0A" size={20} />
          </TouchableOpacity>
          <Text style={styles.h2}>Review your ride</Text>
        </View>

        <Text style={styles.h1}>Ready when you are.</Text>
        <Text style={styles.sub}>
          Check your pickup before requesting a keke.
        </Text>

        {/* Timeline */}
        <View style={{ marginTop: 18, gap: 14 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
            <View style={styles.pickupDot} />
            <View>
              <Text style={styles.rowTitle}>{pickup.name}</Text>
              <Text style={styles.rowSub}>Main entrance · Pickup</Text>
            </View>
          </View>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
            <View style={styles.dropoffSquare} />
            <View>
              <Text style={styles.rowTitle}>{dropoff.name}</Text>
              <Text style={styles.rowSub}>Main entrance · Drop-off</Text>
            </View>
          </View>
        </View>

        <View style={styles.card}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            <MapPin color="#0A0A0A" size={14} />
            <Text style={styles.rowTitle}>Meet at the main entrance</Text>
          </View>
          <Text style={[styles.rowSub, { marginTop: 6, lineHeight: 17 }]}>
            Wait by the {pickup.shortName} sign, beside the campus road. Your
            driver will stop at the curb.
          </Text>
          {!showNoteInput ? (
            <TouchableOpacity
              style={{
                marginTop: 10,
                flexDirection: "row",
                alignItems: "center",
                gap: 6,
              }}
              onPress={() => setShowNoteInput(true)}
            >
              <MessageSquare color="#0A0A0A" size={14} />
              <Text style={styles.rowTitle}>
                {driverNote
                  ? `Note: "${driverNote}"`
                  : "Add a note for your driver +"}
              </Text>
            </TouchableOpacity>
          ) : (
            <View style={{ flexDirection: "row", gap: 8, marginTop: 10 }}>
              <TextInput
                style={[styles.modalInput, { flex: 1, marginTop: 0 }]}
                value={driverNote}
                onChangeText={setDriverNote}
                placeholder="e.g. Wearing a blue hoodie"
              />
              <TouchableOpacity
                style={{
                  backgroundColor: "#0A0A0A",
                  borderRadius: 10,
                  paddingHorizontal: 14,
                  justifyContent: "center",
                }}
                onPress={() => setShowNoteInput(false)}
              >
                <Text
                  style={{ color: "#FFFFFF", fontSize: 12, fontWeight: "700" }}
                >
                  Save
                </Text>
              </TouchableOpacity>
            </View>
          )}
        </View>

        <View style={styles.card}>
          <View style={styles.between}>
            <View
              style={{ flexDirection: "row", alignItems: "center", gap: 10 }}
            >
              <Image
                source={KEKE_IMAGE}
                style={styles.kekeImg}
                resizeMode="contain"
              />
              <View>
                <Text style={styles.rowTitle}>
                  {rideType === "private" ? "Keke Private" : "Keke Shared"}
                </Text>
                <Text style={styles.rowSub}>
                  {rideType === "private"
                    ? "Up to 3 riders"
                    : "1 student · 1 seat"}{" "}
                  · {estimatedMinutes} min ride
                </Text>
              </View>
            </View>
            <Text style={styles.fare}>₦{fare}</Text>
          </View>
        </View>

        <View style={styles.card}>
          <View style={styles.between}>
            <View
              style={{ flexDirection: "row", alignItems: "center", gap: 8 }}
            >
              <Banknote color="#374151" size={16} />
              <View>
                <Text style={styles.rowTitle}>{paymentMethod}</Text>
                <Text style={styles.rowSub}>
                  {paymentMethod === "Cash"
                    ? "Pay your driver after the trip"
                    : "Deducted from BU Campus Wallet"}
                </Text>
              </View>
            </View>
            <TouchableOpacity
              onPress={() =>
                setPaymentMethod((m) =>
                  m === "Cash" ? "Campus Wallet" : "Cash",
                )
              }
            >
              <Text style={styles.rowTitle}>Change</Text>
            </TouchableOpacity>
          </View>
        </View>

        <View
          style={{
            flexDirection: "row",
            justifyContent: "center",
            alignItems: "center",
            gap: 6,
            marginTop: 14,
          }}
        >
          <ShieldCheck color="#6B7280" size={14} />
          <Text style={styles.rowSub}>
            Campus-only rides. Verified drivers.
          </Text>
        </View>
      </ScrollView>

      <TouchableOpacity
        style={styles.primaryBtn}
        disabled={submitting}
        onPress={handleConfirm}
      >
        <Text style={styles.primaryBtnText}>
          {submitting ? "Requesting..." : `Confirm & find a keke · ₦${fare}`}
        </Text>
      </TouchableOpacity>
      <Text style={[styles.rowSub, { textAlign: "center", marginTop: 8 }]}>
        Your ride starts only after you share your pickup code.
      </Text>
    </SafeAreaView>
  );
}

export function FindingKekeScreen({ navigation, route }: any) {
  const { state, apiFetch, refreshState, setActiveRideId } = useBuMove();
  const { rideId, pickup, dropoff } = route.params;
  const pulse = useRef(new Animated.Value(0)).current;

  const ride = state.rides.find((r) => r.id === rideId);

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1,
          duration: 850,
          useNativeDriver: true,
        }),
        Animated.timing(pulse, {
          toValue: 0,
          duration: 850,
          useNativeDriver: true,
        }),
      ]),
    ).start();
  }, [pulse]);

  useEffect(() => {
    if (ride && ["en_route", "arrived", "in_progress"].includes(ride.status)) {
      navigation.replace("OnTrip", { rideId: ride.id });
    }
  }, [ride, navigation]);

  const handleCancel = async () => {
    const response = await apiFetch(`/api/rides/${rideId}/cancel`, {
      method: "POST",
    });
    if (!response.ok) {
      const error = await response
        .json()
        .catch(() => ({ error: "Unable to cancel this request." }));
      Alert.alert(
        "Unable to cancel",
        error.error || "Unable to cancel this request.",
      );
      return;
    }
    setActiveRideId(null);
    await refreshState();
    navigation.navigate("MainTabs");
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.mapHalf}>
        <CampusMap
          locations={state.locations}
          pickup={pickup}
          mode="matching"
          topCenterOverlay={
            <View style={styles.brandPill}>
              <Text style={styles.brandText}>Connecting nearby</Text>
            </View>
          }
        />
      </View>

      <View style={styles.sheet}>
        <View style={styles.handleBar} />
        <Animated.View
          style={{
            opacity: pulse.interpolate({
              inputRange: [0, 1],
              outputRange: [0.55, 1],
            }),
          }}
        >
          <Text style={styles.h1}>Finding your keke</Text>
        </Animated.View>
        <Text style={styles.sub}>
          Your request is visible to available drivers. We&apos;ll update this
          screen as soon as one accepts.
        </Text>

        {/* 4-segment progress bar */}
        <View style={{ flexDirection: "row", gap: 6, marginTop: 14 }}>
          <View style={[styles.segBar, { backgroundColor: "#0A0A0A" }]} />
          <View style={[styles.segBar, { backgroundColor: "#0A0A0A" }]} />
          <View style={styles.segBar} />
          <View style={styles.segBar} />
        </View>

        <View
          style={[
            styles.between,
            {
              marginTop: 16,
              paddingVertical: 10,
              borderTopWidth: 1,
              borderBottomWidth: 1,
              borderColor: "#F3F4F6",
            },
          ]}
        >
          <Text style={styles.rowTitle}>
            {ride?.rideType === "private"
              ? "Keke Private"
              : "Keke Shared · 1 seat"}
          </Text>
          <Text style={styles.fare}>
            ₦{ride?.fareNaira ?? state.fares.sharedFare}
          </Text>
        </View>

        <View style={{ marginTop: 12, gap: 8 }}>
          <Text style={styles.rowTitle}>{pickup.name}</Text>
          <Text style={styles.rowTitle}>{dropoff.name}</Text>
        </View>

        <View
          style={{
            flexDirection: "row",
            justifyContent: "center",
            alignItems: "center",
            gap: 6,
            marginTop: 18,
          }}
        >
          <ShieldCheck color="#6B7280" size={14} />
          <Text style={styles.rowSub}>
            Only university-verified drivers can accept
          </Text>
        </View>

        <TouchableOpacity style={styles.secondaryBtn} onPress={handleCancel}>
          <Text style={styles.rowTitle}>Cancel request</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

export function OnTripScreen({ navigation, route }: any) {
  const { state, apiFetch, refreshState, setActiveRideId } = useBuMove();
  const { rideId } = route.params;
  const [msgModal, setMsgModal] = useState(false);
  const [chatText, setChatText] = useState("");

  const ride = state.rides.find((r) => r.id === rideId);
  const driver = ride?.driverId
    ? state.drivers.find((d) => d.id === ride.driverId)
    : state.drivers[0];
  const pickup =
    state.locations.find((l) => l.id === ride?.pickupId) ?? state.locations[0];
  const dropoff =
    state.locations.find((l) => l.id === ride?.dropoffId) ?? state.locations[1];

  useEffect(() => {
    if (ride?.status === "completed") {
      navigation.replace("TripComplete", { rideId: ride.id });
    }
  }, [ride?.status, ride?.id, navigation]);

  if (!ride) return null;

  const secondsLeft =
    ride.status === "in_progress"
      ? ride.tripSecondsRemaining
      : ride.status === "arrived"
        ? 0
        : ride.etaSecondsRemaining;

  const minsBadge =
    ride.status === "arrived"
      ? "HERE"
      : String(Math.max(1, Math.ceil(secondsLeft / 60)));

  const cancelRide = async () => {
    const response = await apiFetch(`/api/rides/${ride.id}/cancel`, {
      method: "POST",
    });
    if (!response.ok) {
      const error = await response
        .json()
        .catch(() => ({ error: "Unable to cancel this ride." }));
      Alert.alert(
        "Unable to cancel",
        error.error || "Unable to cancel this ride.",
      );
      return;
    }
    setActiveRideId(null);
    await refreshState();
    navigation.navigate("MainTabs");
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.mapHalf}>
        <CampusMap
          locations={state.locations}
          pickup={pickup}
          dropoff={dropoff}
          activeRide={ride}
          drivers={state.drivers}
          mode={ride.status === "in_progress" ? "in_progress" : "en_route"}
          topLeftOverlay={
            <TouchableOpacity
              style={styles.brandPill}
              onPress={() =>
                Alert.alert(
                  "Safety Active",
                  `Live trip shared with ${state.profile.trustedContacts[0]?.name ?? "BU Campus Security"}.`,
                )
              }
            >
              <View
                style={{ flexDirection: "row", alignItems: "center", gap: 5 }}
              >
                <ShieldCheck color="#0A0A0A" size={14} />
                <Text style={styles.brandText}>Safety</Text>
              </View>
            </TouchableOpacity>
          }
        />
      </View>

      <ScrollView
        style={styles.sheet}
        contentContainerStyle={{ paddingBottom: 24 }}
      >
        <View style={styles.handleBar} />
        <View style={styles.between}>
          <View style={{ flex: 1, paddingRight: 12 }}>
            <Text style={styles.h2}>
              {ride.status === "arrived"
                ? "Your keke has arrived"
                : ride.status === "in_progress"
                  ? "Heading to destination"
                  : "Your keke is on its way"}
            </Text>
            <Text style={styles.sub}>
              {ride.status === "in_progress"
                ? `Dropping at ${ride.dropoffName}`
                : `Meet at ${pickup?.shortName ?? "Mandela Hall"} main entrance`}
            </Text>
          </View>
          <View style={styles.timerBox}>
            <Text style={styles.timerBig}>{minsBadge}</Text>
            <Text style={styles.timerSmall}>
              {ride.status === "arrived"
                ? "0:00"
                : `${formatClock(secondsLeft)}`}
            </Text>
          </View>
        </View>

        {/* Driver Profile */}
        <View style={[styles.between, { marginTop: 14 }]}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <Image source={getDriverAvatar(driver?.id)} style={styles.avatar} />
            <View>
              <Text style={styles.rowTitle}>
                {driver?.name ?? "Samuel Adebayo"}
              </Text>
              <Text style={styles.rowSub}>
                ★ {driver?.rating ?? 4.9} · Verified campus driver
              </Text>
            </View>
          </View>
          <CheckCircle2 color="#6B7280" size={18} />
        </View>

        {/* Vehicle Pill */}
        <View style={styles.plateBar}>
          <Text style={styles.rowSub}>
            {ride.rideType === "private" ? "Keke Private" : "Keke Shared"} ·{" "}
            {driver?.vehicleColor ?? "Black / gray"}
          </Text>
          <Text style={styles.rowTitle}>
            {driver?.plateNumber ?? "BU K-024"}
          </Text>
        </View>

        {/* Pickup Code */}
        <View style={styles.pinRow}>
          <View>
            <Text style={styles.rowTitle}>Your pickup code</Text>
            <Text style={styles.rowSub}>Share only when you board</Text>
          </View>
          <View style={{ flexDirection: "row", gap: 6 }}>
            {ride.pickupCode.split("").map((d, i) => (
              <View key={i} style={styles.pinDigitBox}>
                <Text style={styles.pinDigit}>{d}</Text>
              </View>
            ))}
          </View>
        </View>

        <View style={{ flexDirection: "row", gap: 8, marginTop: 14 }}>
          <TouchableOpacity
            style={[styles.secondaryBtn, { flex: 1, marginTop: 0 }]}
            onPress={() =>
              Alert.alert(
                "Calling Driver",
                `Dialing ${driver?.name} (${driver?.phone})...`,
              )
            }
          >
            <View
              style={{ flexDirection: "row", alignItems: "center", gap: 6 }}
            >
              <Phone color="#0A0A0A" size={14} />
              <Text style={styles.rowTitle}>Call driver</Text>
            </View>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.secondaryBtn, { flex: 1, marginTop: 0 }]}
            onPress={() => setMsgModal(true)}
          >
            <View
              style={{ flexDirection: "row", alignItems: "center", gap: 6 }}
            >
              <MessageSquare color="#0A0A0A" size={14} />
              <Text style={styles.rowTitle}>Message</Text>
            </View>
          </TouchableOpacity>
        </View>

        <View style={[styles.between, { marginTop: 14 }]}>
          <TouchableOpacity
            style={{ flexDirection: "row", alignItems: "center", gap: 4 }}
            onPress={() =>
              Share.share({
                message: `BU Move Ride ${ride.receiptCode}: ${ride.pickupName} → ${ride.dropoffName} with ${driver?.name} (${driver?.plateNumber}).`,
              })
            }
          >
            <Share2 color="#374151" size={14} />
            <Text style={styles.rowTitle}>Share trip</Text>
          </TouchableOpacity>

          {ride.status !== "in_progress" && (
            <TouchableOpacity onPress={cancelRide}>
              <Text
                style={{ color: "#6B7280", fontSize: 12, fontWeight: "600" }}
              >
                Cancel ride
              </Text>
            </TouchableOpacity>
          )}
        </View>

        <View style={styles.footerDropoff}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <MapPin color="#4B5563" size={14} />
            <View>
              <Text style={styles.rowTitle}>{ride.dropoffName}</Text>
              <Text style={styles.rowSub}>
                {ride.estimatedMinutes} min ride · Pay{" "}
                {ride.paymentMethod.toLowerCase()} after your trip
              </Text>
            </View>
          </View>
          <Text style={styles.rowTitle}>₦{ride.fareNaira}</Text>
        </View>
      </ScrollView>

      <Modal visible={msgModal} transparent animationType="fade">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.h2}>Message {driver?.name}</Text>
            <TextInput
              style={styles.modalInput}
              value={chatText}
              onChangeText={setChatText}
              placeholder="I'm standing by the main entrance..."
            />
            <TouchableOpacity
              style={styles.primaryBtn}
              onPress={() => {
                setChatText("");
                setMsgModal(false);
                Alert.alert("Sent", "Message delivered to your keke driver.");
              }}
            >
              <Text style={styles.primaryBtnText}>Send Message</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

export function TripCompleteScreen({ navigation, route }: any) {
  const { state, apiFetch, refreshState, setActiveRideId } = useBuMove();
  const { rideId } = route.params;
  const [stars, setStars] = useState(5);
  const [tags, setTags] = useState<string[]>(["Safe ride", "On time"]);

  const ride = state.rides.find((r) => r.id === rideId);
  const driver = ride?.driverId
    ? state.drivers.find((d) => d.id === ride.driverId)
    : state.drivers[0];

  const handleDone = async () => {
    if (ride) {
      await apiFetch(`/api/rides/${ride.id}/rate`, {
        method: "POST",
        body: JSON.stringify({ rating: stars, feedbackTags: tags }),
      }).catch(() => {});
    }
    setActiveRideId(null);
    await refreshState();
    navigation.navigate("MainTabs");
  };

  const handleShareReceipt = () => {
    if (!ride) return;
    Share.share({
      message: `BU Move Receipt ${ride.receiptCode}\n${ride.pickupName} -> ${ride.dropoffName}\nTotal Paid: ₦${ride.fareNaira} (${ride.paymentMethod})`,
    });
  };

  return (
    <SafeAreaView style={styles.page}>
      <ScrollView>
        <View style={styles.between}>
          <TouchableOpacity onPress={handleDone}>
            <ArrowLeft color="#0A0A0A" size={20} />
          </TouchableOpacity>
          <Text style={styles.rowTitle}>Trip complete</Text>
          <TouchableOpacity
            onPress={() =>
              navigation.navigate("MainTabs", { screen: "HelpTab" })
            }
          >
            <HelpCircle color="#0A0A0A" size={20} />
          </TouchableOpacity>
        </View>

        <View style={{ alignItems: "center", marginTop: 18 }}>
          <View style={styles.checkCircle}>
            <Check color="#FFFFFF" size={22} />
          </View>
          <Text style={[styles.h1, { marginTop: 12 }]}>
            You&apos;ve arrived.
          </Text>
          <Text style={styles.sub}>
            Hope the ride made your day a little easier.
          </Text>
        </View>

        <Text style={[styles.rowTitle, { textAlign: "center", marginTop: 18 }]}>
          How was your ride with {driver?.name.split(" ")[0] ?? "Samuel"}?
        </Text>
        <View
          style={{
            flexDirection: "row",
            justifyContent: "center",
            gap: 10,
            marginTop: 10,
          }}
        >
          {[1, 2, 3, 4, 5].map((n) => (
            <TouchableOpacity key={n} onPress={() => setStars(n)}>
              <Star
                color="#0A0A0A"
                fill={n <= stars ? "#0A0A0A" : "transparent"}
                size={28}
              />
            </TouchableOpacity>
          ))}
        </View>

        <View
          style={{
            flexDirection: "row",
            justifyContent: "center",
            gap: 8,
            marginTop: 14,
            flexWrap: "wrap",
          }}
        >
          {["Safe ride", "Friendly driver", "On time"].map((t) => {
            const active = tags.includes(t);
            return (
              <TouchableOpacity
                key={t}
                style={[
                  styles.chip,
                  active && {
                    backgroundColor: "#0A0A0A",
                    borderColor: "#0A0A0A",
                  },
                ]}
                onPress={() =>
                  setTags((prev) =>
                    prev.includes(t)
                      ? prev.filter((x) => x !== t)
                      : [...prev, t],
                  )
                }
              >
                <Text style={[styles.chipText, active && { color: "#FFFFFF" }]}>
                  {t}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {ride && (
          <View style={[styles.card, { marginTop: 18 }]}>
            <View style={styles.between}>
              <Text style={styles.rowTitle}>Your trip receipt</Text>
              <Text style={styles.rowSub}>{ride.receiptCode}</Text>
            </View>
            <Text style={[styles.rowTitle, { marginTop: 10 }]}>
              {ride.pickupName}
            </Text>
            <Text style={[styles.rowTitle, { marginTop: 4 }]}>
              {ride.dropoffName}
            </Text>
            <View style={[styles.between, { marginTop: 10 }]}>
              <Text style={styles.rowSub}>Today · Babcock Campus</Text>
              <Text style={styles.rowSub}>
                {ride.distanceKm} km · {ride.estimatedMinutes} min
              </Text>
            </View>
            <View
              style={[
                styles.between,
                {
                  marginTop: 12,
                  paddingTop: 10,
                  borderTopWidth: 1,
                  borderColor: "#E5E7EB",
                },
              ]}
            >
              <View>
                <Text style={styles.rowTitle}>Total paid</Text>
                <Text style={styles.rowSub}>
                  {ride.paymentMethod} · Paid to driver
                </Text>
              </View>
              <Text style={styles.fare}>₦{ride.fareNaira}</Text>
            </View>
          </View>
        )}

        <View style={[styles.between, { marginTop: 14, paddingHorizontal: 4 }]}>
          <TouchableOpacity
            style={{ flexDirection: "row", alignItems: "center", gap: 6 }}
            onPress={handleShareReceipt}
          >
            <Download color="#0A0A0A" size={14} />
            <Text style={styles.rowTitle}>Download receipt</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={{ flexDirection: "row", alignItems: "center", gap: 6 }}
            onPress={() =>
              navigation.navigate("MainTabs", { screen: "HelpTab" })
            }
          >
            <HelpCircle color="#0A0A0A" size={14} />
            <Text style={styles.rowTitle}>Get trip help</Text>
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          style={[styles.primaryBtn, { marginTop: 22 }]}
          onPress={handleDone}
        >
          <Text style={styles.primaryBtnText}>Submit rating & done</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#FFFFFF" },
  page: { flex: 1, backgroundColor: "#FFFFFF", padding: 20 },
  mapHalf: { height: "46%" },
  sheet: {
    flex: 1,
    backgroundColor: "#FFFFFF",
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    paddingHorizontal: 20,
    paddingTop: 12,
    marginTop: -20,
  },
  handleBar: {
    width: 38,
    height: 4,
    borderRadius: 2,
    backgroundColor: "#E5E7EB",
    alignSelf: "center",
    marginBottom: 14,
  },
  backendNotice: {
    marginBottom: 14,
    padding: 12,
    borderRadius: 12,
    backgroundColor: "#FFF7ED",
    borderWidth: 1,
    borderColor: "#FED7AA",
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  backendNoticeTitle: { color: "#9A3412", fontSize: 12, fontWeight: "700" },
  backendNoticeText: {
    marginTop: 3,
    color: "#7C2D12",
    fontSize: 11,
    lineHeight: 16,
  },
  backendRetry: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: "#9A3412",
    alignItems: "center",
    justifyContent: "center",
  },
  brandPill: {
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  brandText: { fontSize: 12, fontWeight: "700", color: "#0A0A0A" },
  circleBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  h1: { fontSize: 24, fontWeight: "700", color: "#0A0A0A" },
  h2: { fontSize: 18, fontWeight: "700", color: "#0A0A0A" },
  sub: { fontSize: 12, color: "#6B7280", marginTop: 4 },
  pickupRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 12,
  },
  pickupPickerBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    flex: 1,
  },
  pickupLabel: {
    fontSize: 12,
    color: "#4B5563",
    fontWeight: "500",
    flexShrink: 1,
  },
  gpsLink: {
    fontSize: 12,
    fontWeight: "700",
    color: "#0A0A0A",
    textDecorationLine: "underline",
  },
  searchTrigger: {
    marginTop: 12,
    backgroundColor: "#F3F4F6",
    borderRadius: 16,
    padding: 15,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  searchPlaceholder: { fontSize: 14, fontWeight: "600", color: "#111827" },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8,
    backgroundColor: "#FFFFFF",
  },
  chipText: { fontSize: 12, fontWeight: "600", color: "#111827" },
  recentCard: {
    marginTop: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 8,
  },
  recentIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#F3F4F6",
    alignItems: "center",
    justifyContent: "center",
  },
  safetyBar: {
    marginTop: 16,
    backgroundColor: "#F3F4F6",
    padding: 12,
    borderRadius: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  safetyText: { fontSize: 12, color: "#4B5563" },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 12,
  },
  backBtn: { padding: 4 },
  pickupBox: {
    marginTop: 12,
    backgroundColor: "#F3F4F6",
    borderRadius: 12,
    padding: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  pickupDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    borderWidth: 2,
    borderColor: "#0A0A0A",
  },
  dropoffSquare: {
    width: 10,
    height: 10,
    backgroundColor: "#0A0A0A",
  },
  pickupBoxText: { fontSize: 13, fontWeight: "600", color: "#0A0A0A" },
  searchInputWrap: {
    marginTop: 10,
    borderWidth: 2,
    borderColor: "#0A0A0A",
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  searchInput: { flex: 1, fontSize: 13, color: "#0A0A0A" },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 18,
    marginBottom: 6,
  },
  sectionCaps: { fontSize: 11, fontWeight: "700", color: "#9CA3AF" },
  listRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderColor: "#F3F4F6",
  },
  pinSquare: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: "#F3F4F6",
    alignItems: "center",
    justifyContent: "center",
  },
  coordsSmall: { fontSize: 10, color: "#9CA3AF", marginTop: 2 },
  mapPickerLink: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 16,
  },
  pickerFooter: {
    padding: 20,
    backgroundColor: "#FFFFFF",
    borderTopWidth: 1,
    borderColor: "#E5E7EB",
  },
  between: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  badge: {
    backgroundColor: "#F3F4F6",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  badgeText: { fontSize: 11, fontWeight: "600", color: "#374151" },
  optionCard: {
    marginTop: 12,
    padding: 14,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: "#E5E7EB",
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  optionActive: { borderColor: "#0A0A0A", backgroundColor: "#F9FAFB" },
  kekeImg: {
    width: 48,
    height: 38,
    borderRadius: 8,
    backgroundColor: "#FFFFFF",
  },
  etaSmall: { fontSize: 11, fontWeight: "600", color: "#374151", marginTop: 2 },
  fare: { fontSize: 16, fontWeight: "700", color: "#0A0A0A" },
  paymentRow: {
    marginTop: 14,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderColor: "#F3F4F6",
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  primaryBtn: {
    marginTop: 14,
    backgroundColor: "#0A0A0A",
    borderRadius: 14,
    paddingVertical: 15,
    alignItems: "center",
  },
  primaryBtnText: { color: "#FFFFFF", fontWeight: "700", fontSize: 13 },
  secondaryBtn: {
    marginTop: 16,
    backgroundColor: "#F3F4F6",
    borderRadius: 14,
    paddingVertical: 13,
    alignItems: "center",
  },
  card: {
    marginTop: 12,
    backgroundColor: "#F9FAFB",
    borderWidth: 1,
    borderColor: "#E5E7EB",
    borderRadius: 16,
    padding: 14,
  },
  segBar: { flex: 1, height: 4, borderRadius: 2, backgroundColor: "#E5E7EB" },
  timerBox: {
    backgroundColor: "#0A0A0A",
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    alignItems: "center",
    minWidth: 56,
  },
  timerBig: { color: "#FFFFFF", fontWeight: "700", fontSize: 15 },
  timerSmall: { color: "#D1D5DB", fontSize: 10, marginTop: 1 },
  avatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: "#E5E7EB",
  },
  plateBar: {
    marginTop: 12,
    backgroundColor: "#F3F4F6",
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  pinRow: {
    marginTop: 14,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  pinDigitBox: {
    width: 30,
    height: 34,
    borderRadius: 8,
    backgroundColor: "#F3F4F6",
    alignItems: "center",
    justifyContent: "center",
  },
  pinDigit: { fontSize: 14, fontWeight: "700", color: "#0A0A0A" },
  footerDropoff: {
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderColor: "#F3F4F6",
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  checkCircle: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: "#0A0A0A",
    alignItems: "center",
    justifyContent: "center",
  },
  rowTitle: { fontSize: 13, fontWeight: "700", color: "#0A0A0A" },
  rowSub: { fontSize: 11, color: "#6B7280", marginTop: 2 },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.45)",
    justifyContent: "flex-end",
  },
  modalCard: {
    backgroundColor: "#FFFFFF",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  modalInput: {
    marginTop: 10,
    borderWidth: 1,
    borderColor: "#D1D5DB",
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    backgroundColor: "#FFFFFF",
  },
});
