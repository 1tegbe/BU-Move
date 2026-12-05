import React, { useRef } from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import MapView, {
  Circle,
  Marker,
  Polyline,
  PROVIDER_GOOGLE,
} from "react-native-maps";
import * as Location from "expo-location";
import { Crosshair, Navigation } from "lucide-react-native";
import { BABCOCK_CENTER } from "../config/api";
import type { CampusLocation, Driver, Ride } from "../types/bumove";

interface CampusMapProps {
  locations: CampusLocation[];
  pickup?: CampusLocation;
  dropoff?: CampusLocation;
  drivers?: Driver[];
  activeRide?: Ride | null;
  mode?:
    | "home"
    | "picker"
    | "route"
    | "matching"
    | "en_route"
    | "in_progress"
    | "admin";
  showAllDrivers?: boolean;
  onSelectLocation?: (loc: CampusLocation) => void;
  onUseGpsCoordinates?: (lat: number, lng: number) => void;
  topLeftOverlay?: React.ReactNode;
  topCenterOverlay?: React.ReactNode;
  topRightOverlay?: React.ReactNode;
}

export function CampusMap({
  locations,
  pickup,
  dropoff,
  drivers = [],
  activeRide,
  mode = "home",
  showAllDrivers = false,
  onSelectLocation,
  onUseGpsCoordinates,
  topLeftOverlay,
  topCenterOverlay,
  topRightOverlay,
}: CampusMapProps) {
  const mapRef = useRef<MapView>(null);

  const handleLocateMe = async () => {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== "granted") return;
    const pos = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.High,
    });
    const lat = Number(pos.coords.latitude.toFixed(6));
    const lng = Number(pos.coords.longitude.toFixed(6));

    mapRef.current?.animateToRegion(
      {
        latitude: lat,
        longitude: lng,
        latitudeDelta: 0.005,
        longitudeDelta: 0.005,
      },
      400,
    );
    onUseGpsCoordinates?.(lat, lng);
  };

  const assignedDriver = activeRide?.driverId
    ? drivers.find((d) => d.id === activeRide.driverId)
    : undefined;

  const visibleDrivers = showAllDrivers
    ? drivers.filter((d) => d.status !== "offline")
    : assignedDriver
      ? [assignedDriver]
      : [];

  const initialRegion = pickup
    ? {
        latitude: pickup.lat,
        longitude: pickup.lng,
        latitudeDelta: 0.0078,
        longitudeDelta: 0.0078,
      }
    : BABCOCK_CENTER;

  return (
    <View style={styles.container}>
      <MapView
        ref={mapRef}
        provider={PROVIDER_GOOGLE}
        style={StyleSheet.absoluteFill}
        initialRegion={initialRegion}
        showsUserLocation
        showsMyLocationButton={false}
      >
        {(mode === "picker" || mode === "admin") &&
          locations.map((loc) => (
            <Marker
              key={loc.id}
              coordinate={{ latitude: loc.lat, longitude: loc.lng }}
              title={loc.name}
              description={loc.subtitle}
              pinColor={dropoff?.id === loc.id ? "#0A0A0A" : "#6B7280"}
              onPress={() => onSelectLocation?.(loc)}
            />
          ))}

        {pickup && (
          <Marker
            coordinate={{ latitude: pickup.lat, longitude: pickup.lng }}
            title={`Pickup: ${pickup.name}`}
          >
            <View style={styles.pickupWrap}>
              <View style={styles.pickupPin}>
                <View style={styles.pickupDot} />
              </View>
              <View style={styles.pickupTag}>
                <Text style={styles.pickupTagText}>{pickup.shortName}</Text>
              </View>
            </View>
          </Marker>
        )}

        {mode === "matching" && pickup && (
          <>
            <Circle
              center={{ latitude: pickup.lat, longitude: pickup.lng }}
              radius={140}
              strokeColor="rgba(10,10,10,0.35)"
              fillColor="rgba(10,10,10,0.06)"
            />
            <Circle
              center={{ latitude: pickup.lat, longitude: pickup.lng }}
              radius={260}
              strokeColor="rgba(10,10,10,0.18)"
              fillColor="rgba(10,10,10,0.03)"
            />
          </>
        )}

        {dropoff && dropoff.id !== pickup?.id && (
          <Marker
            coordinate={{ latitude: dropoff.lat, longitude: dropoff.lng }}
            title={`Drop-off: ${dropoff.name}`}
          >
            <View style={styles.dropoffPin}>
              <Text style={styles.dropoffText}>{dropoff.shortName}</Text>
            </View>
          </Marker>
        )}

        {visibleDrivers.map((drv) => (
          <Marker
            key={drv.id}
            coordinate={{ latitude: drv.lat, longitude: drv.lng }}
            title={`${drv.name} (${drv.plateNumber})`}
            description={drv.vehicleModel}
          >
            <View style={styles.kekeBadge}>
              <Navigation color="#0A0A0A" size={14} />
            </View>
          </Marker>
        ))}

        {pickup &&
          dropoff &&
          (mode === "route" ||
            mode === "en_route" ||
            mode === "in_progress" ||
            mode === "admin") && (
            <Polyline
              coordinates={[
                { latitude: pickup.lat, longitude: pickup.lng },
                { latitude: dropoff.lat, longitude: dropoff.lng },
              ]}
              strokeColor="#0A0A0A"
              strokeWidth={4}
            />
          )}
      </MapView>

      <View style={styles.overlayTop} pointerEvents="box-none">
        <View>{topLeftOverlay}</View>
        <View>{topCenterOverlay}</View>
        <View>{topRightOverlay}</View>
      </View>

      <TouchableOpacity
        style={styles.gpsBtn}
        onPress={handleLocateMe}
        activeOpacity={0.85}
      >
        <Crosshair color="#0A0A0A" size={18} />
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#EFEFEF" },
  overlayTop: {
    position: "absolute",
    top: 12,
    left: 14,
    right: 14,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  gpsBtn: {
    position: "absolute",
    right: 14,
    bottom: 28,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOpacity: 0.16,
    shadowRadius: 6,
    elevation: 4,
  },
  pickupWrap: { alignItems: "center" },
  pickupPin: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: "#FFFFFF",
    borderWidth: 2,
    borderColor: "#0A0A0A",
    alignItems: "center",
    justifyContent: "center",
  },
  pickupDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#0A0A0A",
  },
  pickupTag: {
    marginTop: 4,
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  pickupTagText: { fontSize: 10, fontWeight: "700", color: "#0A0A0A" },
  dropoffPin: {
    backgroundColor: "#0A0A0A",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  dropoffText: {
    color: "#FFFFFF",
    fontSize: 11,
    fontWeight: "700",
  },
  kekeBadge: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: "#FFFFFF",
    borderWidth: 2,
    borderColor: "#0A0A0A",
    alignItems: "center",
    justifyContent: "center",
  },
});
