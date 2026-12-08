import React, { useMemo, useState } from 'react';
import {
  Alert,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CheckCircle2, KeyRound, LogOut, Navigation, Phone, Power, Star, Wallet } from 'lucide-react-native';
import { CampusMap } from '../components/CampusMap';
import { formatClock } from '../config/api';
import { getDriverAvatar } from '../constants/assets';
import { useBuMove } from '../context/BuMoveContext';

export function DriverScreen() {
  const {
    state,
    identity,
    updateDriver,
    assignDriverToRide,
    updateRideStatus,
    signOut,
  } = useBuMove();
  const [pinInput, setPinInput] = useState('');
  const [dismissedIds, setDismissedIds] = useState<string[]>([]);

  const driver =
    (identity?.driverId
      ? state.drivers.find((d) => d.id === identity.driverId)
      : undefined) ?? state.drivers[0];

  const activeRide = useMemo(
    () =>
      state.rides.find(
        (r) =>
          r.driverId === driver?.id &&
          ['en_route', 'arrived', 'in_progress'].includes(r.status)
      ),
    [state.rides, driver]
  );

  const incoming = useMemo(
    () => state.rides.filter((r) => r.status === 'matching' && !dismissedIds.includes(r.id)),
    [state.rides, dismissedIds]
  );

  const completed = useMemo(
    () => state.rides.filter((r) => r.driverId === driver?.id && r.status === 'completed'),
    [state.rides, driver]
  );

  const earnings = completed.reduce((sum, r) => sum + r.fareNaira, 0);

  const toggleOnline = async () => {
    if (!driver || driver.status === 'busy') return;
    const next = driver.status === 'offline' ? 'online' : 'offline';
    try {
      await updateDriver(driver.id, { status: next });
    } catch (error) {
      Alert.alert('Status error', error instanceof Error ? error.message : 'Unable to update status.');
    }
  };

  const acceptRide = async (rideId: string) => {
    if (!driver) return;
    try {
      await assignDriverToRide(rideId, driver.id);
      setPinInput('');
    } catch (error) {
      Alert.alert('Accept failed', error instanceof Error ? error.message : 'Unable to accept ride.');
    }
  };

  const updateStatus = async (rideId: string, status: string, pickupCodeInput?: string) => {
    const res = await updateRideStatus(rideId, status as any, pickupCodeInput);
    if (!res.ok) {
      Alert.alert('Verification failed', res.error || 'Incorrect 4-digit student PIN');
      return;
    }
    setPinInput('');
  };

  const pickupLoc = activeRide
    ? state.locations.find((l) => l.id === activeRide.pickupId) ?? state.locations[0]
    : state.locations[0];
  const dropoffLoc = activeRide
    ? state.locations.find((l) => l.id === activeRide.dropoffId) ?? state.locations[1]
    : state.locations[1];

  return (
    <SafeAreaView style={styles.page}>
      <View style={styles.header}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Image source={getDriverAvatar(driver?.id)} style={styles.avatar} />
          <View>
            <Text style={styles.h2}>{driver?.name}</Text>
            <Text style={styles.sub}>
              {driver?.plateNumber} · ★ {driver?.rating}
            </Text>
          </View>
        </View>
        <TouchableOpacity
          style={[
            styles.statusPill,
            driver?.status === 'online'
              ? { backgroundColor: '#059669' }
              : driver?.status === 'busy'
                ? { backgroundColor: '#0A0A0A' }
                : { backgroundColor: '#E5E7EB' },
          ]}
          onPress={toggleOnline}
        >
          <Power color={driver?.status === 'offline' ? '#374151' : '#FFFFFF'} size={13} />
          <Text
            style={[
              styles.statusText,
              { color: driver?.status === 'offline' ? '#374151' : '#FFFFFF' },
            ]}
          >
            {driver?.status}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Sign out"
          style={styles.signOut}
          onPress={() => signOut().catch((error: unknown) =>
            Alert.alert('Unable to sign out', error instanceof Error ? error.message : 'Please try again.')
          )}
        >
          <LogOut color="#374151" size={16} />
        </TouchableOpacity>
      </View>

      {activeRide ? (
        <ScrollView style={{ flex: 1 }}>
          <View style={{ height: 230, borderRadius: 18, overflow: 'hidden' }}>
            <CampusMap
              locations={state.locations}
              pickup={pickupLoc}
              dropoff={dropoffLoc}
              activeRide={activeRide}
              drivers={state.drivers}
              mode={activeRide.status === 'in_progress' ? 'in_progress' : 'en_route'}
              topLeftOverlay={
                <View style={styles.etaPill}>
                  <Navigation color="#FFFFFF" size={12} />
                  <Text style={{ color: '#FFFFFF', fontSize: 11, fontWeight: '700' }}>
                    {activeRide.status === 'en_route'
                      ? `Pickup in ${formatClock(activeRide.etaSecondsRemaining)}`
                      : activeRide.status === 'arrived'
                        ? 'At pickup point'
                        : `Drop-off in ${formatClock(activeRide.tripSecondsRemaining)}`}
                  </Text>
                </View>
              }
            />
          </View>

          <View style={styles.card}>
            <View style={styles.between}>
              <Text style={styles.h2}>{activeRide.studentName}</Text>
              <Text style={styles.h2}>₦{activeRide.fareNaira}</Text>
            </View>
            <Text style={styles.sub}>
              {activeRide.pickupName} → {activeRide.dropoffName}
            </Text>
            {activeRide.driverNote ? (
              <Text style={[styles.sub, { marginTop: 6, color: '#0A0A0A' }]}>
                Note: &ldquo;{activeRide.driverNote}&rdquo;
              </Text>
            ) : null}

            {activeRide.status === 'en_route' && (
              <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
                <TouchableOpacity
                  style={styles.declineBtn}
                  onPress={() => Alert.alert('Calling Student', `Calling ${activeRide.studentName}...`)}
                >
                  <Phone color="#0A0A0A" size={15} />
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.primaryBtn, { flex: 1, marginTop: 0 }]}
                  onPress={() => updateStatus(activeRide.id, 'arrived')}
                >
                  <Text style={styles.primaryBtnText}>I&apos;ve Arrived at Pickup</Text>
                </TouchableOpacity>
              </View>
            )}

            {activeRide.status === 'arrived' && (
              <View style={{ marginTop: 12 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 }}>
                  <KeyRound color="#0A0A0A" size={14} />
                  <Text style={styles.rowTitle}>
                    Enter the student&apos;s 4-digit PIN
                  </Text>
                </View>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <TextInput
                    style={[styles.input, { flex: 1 }]}
                    value={pinInput}
                    onChangeText={setPinInput}
                    keyboardType="numeric"
                    maxLength={4}
                    placeholder="4-digit PIN"
                  />
                  <TouchableOpacity
                    style={[styles.primaryBtn, { marginTop: 0, paddingHorizontal: 18 }]}
                    onPress={() => updateStatus(activeRide.id, 'in_progress', pinInput)}
                  >
                    <Text style={styles.primaryBtnText}>Start</Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}

            {activeRide.status === 'in_progress' && (
              <TouchableOpacity
                style={[styles.primaryBtn, { backgroundColor: '#047857' }]}
                onPress={() => updateStatus(activeRide.id, 'completed')}
              >
                <Text style={styles.primaryBtnText}>
                  Complete Trip · Collect ₦{activeRide.fareNaira}
                </Text>
              </TouchableOpacity>
            )}
          </View>
        </ScrollView>
      ) : (
        <ScrollView>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={[styles.card, { flex: 1 }]}>
              <Wallet color="#6B7280" size={16} />
              <Text style={styles.sub}>Today&apos;s Earnings</Text>
              <Text style={styles.h2}>₦{earnings.toLocaleString()}</Text>
            </View>
            <View style={[styles.card, { flex: 1 }]}>
              <Star color="#6B7280" size={16} />
              <Text style={styles.sub}>Campus Rating</Text>
              <Text style={styles.h2}>
                {driver?.rating} ({driver?.totalTrips})
              </Text>
            </View>
          </View>

          <Text style={[styles.sectionCaps, { marginTop: 18 }]}>INCOMING RIDE REQUESTS</Text>
          {driver?.status === 'offline' ? (
            <View style={styles.card}>
              <Text style={styles.rowTitle}>You are currently offline</Text>
              <Text style={styles.rowSub}>
                Go online to receive Babcock University student ride requests.
              </Text>
              <TouchableOpacity style={styles.primaryBtn} onPress={toggleOnline}>
                <Text style={styles.primaryBtnText}>Go Online Now</Text>
              </TouchableOpacity>
            </View>
          ) : incoming.length === 0 ? (
            <View style={styles.card}>
              <Text style={styles.rowSub}>Waiting for student ride requests...</Text>
            </View>
          ) : (
            incoming.map((req) => (
              <View key={req.id} style={[styles.card, { borderColor: '#0A0A0A', borderWidth: 2 }]}>
                <View style={styles.between}>
                  <Text style={styles.rowTitle}>
                    {req.studentName} · {req.rideType === 'private' ? 'Keke Private' : 'Keke Shared'}
                  </Text>
                  <Text style={styles.h2}>₦{req.fareNaira}</Text>
                </View>
                <Text style={styles.rowSub}>
                  {req.pickupName} → {req.dropoffName}
                </Text>
                <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
                  <TouchableOpacity
                    style={styles.declineBtn}
                    onPress={() => setDismissedIds((prev) => [...prev, req.id])}
                  >
                    <Text style={styles.rowTitle}>Decline</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.primaryBtn, { flex: 1, marginTop: 0 }]}
                    onPress={() => acceptRide(req.id)}
                  >
                    <Text style={styles.primaryBtnText}>Accept ({req.distanceKm} km)</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ))
          )}

          <Text style={[styles.sectionCaps, { marginTop: 18 }]}>COMPLETED TRIPS</Text>
          {completed.map((c) => (
            <View key={c.id} style={styles.card}>
              <View style={styles.between}>
                <Text style={styles.rowTitle}>
                  {c.pickupName} → {c.dropoffName}
                </Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                  <CheckCircle2 color="#047857" size={14} />
                  <Text style={styles.rowTitle}>₦{c.fareNaira}</Text>
                </View>
              </View>
              <Text style={styles.rowSub}>
                {c.receiptCode} · {c.studentName}
              </Text>
            </View>
          ))}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#FFFFFF', padding: 16 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  avatar: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#E5E7EB' },
  h2: { fontSize: 17, fontWeight: '700', color: '#0A0A0A' },
  sub: { fontSize: 12, color: '#6B7280', marginTop: 2 },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
  },
  signOut: { width: 34, height: 34, borderRadius: 17, backgroundColor: '#F3F4F6', alignItems: 'center', justifyContent: 'center' },
  statusText: { fontSize: 11, fontWeight: '700', textTransform: 'capitalize' },
  chip: { borderWidth: 1, borderColor: '#E5E7EB', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 },
  chipActive: { backgroundColor: '#0A0A0A', borderColor: '#0A0A0A' },
  chipText: { fontSize: 11, fontWeight: '600', color: '#111827' },
  etaPill: {
    backgroundColor: '#0A0A0A',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  card: {
    marginTop: 10,
    backgroundColor: '#F9FAFB',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 16,
    padding: 14,
  },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  rowTitle: { fontSize: 13, fontWeight: '700', color: '#0A0A0A' },
  rowSub: { fontSize: 11, color: '#6B7280', marginTop: 2 },
  sectionCaps: { fontSize: 11, fontWeight: '700', color: '#6B7280' },
  input: {
    borderWidth: 1.5,
    borderColor: '#0A0A0A',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: '#FFFFFF',
    fontWeight: '700',
  },
  primaryBtn: {
    marginTop: 12,
    backgroundColor: '#0A0A0A',
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: 'center',
  },
  primaryBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 13 },
  declineBtn: {
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 12,
    paddingHorizontal: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
