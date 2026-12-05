import React from "react";
import {
  ActivityIndicator,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { BusFront } from "lucide-react-native";

export function SplashScreen() {
  return (
    <View style={styles.page}>
      <StatusBar barStyle="light-content" />
      <View style={styles.brandMark}>
        <BusFront color="#FFFFFF" size={38} strokeWidth={2.2} />
      </View>
      <Text style={styles.brand}>BU Move</Text>
      <Text style={styles.campus}>BABCOCK UNIVERSITY</Text>
      <ActivityIndicator size="large" color="#93C5FD" style={styles.spinner} />
      <Text style={styles.loading}>Getting your campus ready</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#102A56",
  },
  brandMark: {
    width: 82,
    height: 82,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 27,
    backgroundColor: "#2563EB",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.24)",
  },
  brand: {
    marginTop: 18,
    color: "#FFFFFF",
    fontSize: 29,
    fontWeight: "800",
    letterSpacing: -0.7,
  },
  campus: {
    marginTop: 5,
    color: "#BFDBFE",
    fontSize: 9,
    fontWeight: "700",
    letterSpacing: 2,
  },
  spinner: { marginTop: 42 },
  loading: {
    marginTop: 13,
    color: "#DBEAFE",
    fontSize: 12,
    fontWeight: "600",
    letterSpacing: 0.2,
  },
});
