import React, { useState } from 'react';
import {
  Alert,
  Modal,
  SafeAreaView,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Banknote, Download, GraduationCap, LogOut, Plus, ShieldCheck, SlidersHorizontal, X } from 'lucide-react-native';
import { useBuMove } from '../context/BuMoveContext';

function isValidPhoneNumber(value: string) {
  const digits = value.replace(/\D/g, '');
  return /^\+?[\d\s().-]{7,20}$/.test(value) && digits.length >= 7 && digits.length <= 15;
}

export function ActivityScreen({ navigation }: any) {
  const { state, setPickupId, setDropoffId } = useBuMove();
  const studentRides = state.rides.filter(
    (r) => r.studentName === state.profile.name || r.studentEmail === state.profile.email
  );

  return (
    <SafeAreaView style={styles.page}>
      <Text style={styles.h1}>Activity</Text>
      <Text style={styles.sub}>Your recent campus rides & receipts</Text>

      <ScrollView style={{ marginTop: 16 }}>
        {studentRides.length === 0 ? (
          <View style={styles.card}>
            <Text style={styles.rowSub}>No rides recorded yet. Book a keke from Home.</Text>
          </View>
        ) : (
          studentRides.map((r) => (
            <View key={r.id} style={styles.card}>
              <View style={styles.between}>
                <Text style={styles.rowSub}>{r.receiptCode}</Text>
                <Text style={styles.statusText}>{r.status.replace('_', ' ')}</Text>
              </View>
              <Text style={[styles.rowTitle, { marginTop: 6 }]}>
                {r.pickupName} → {r.dropoffName}
              </Text>
              <View style={[styles.between, { marginTop: 8 }]}>
                <Text style={styles.rowSub}>
                  {r.rideType === 'private' ? 'Keke Private' : 'Keke Shared'} · {r.distanceKm} km
                </Text>
                <Text style={styles.rowTitle}>₦{r.fareNaira}</Text>
              </View>
              <View style={[styles.between, styles.cardFooter]}>
                <TouchableOpacity
                  style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}
                  onPress={() =>
                    Share.share({
                      message: `BU Move Receipt ${r.receiptCode}: ${r.pickupName} -> ${r.dropoffName} · ₦${r.fareNaira}`,
                    })
                  }
                >
                  <Download color="#374151" size={13} />
                  <Text style={styles.rowSub}>Receipt</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => {
                    setPickupId(r.pickupId);
                    setDropoffId(r.dropoffId);
                    navigation.navigate('ChooseRide');
                  }}
                >
                  <Text style={styles.rebookText}>Rebook route →</Text>
                </TouchableOpacity>
              </View>
            </View>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

export function HelpScreen() {
  const { apiFetch, refreshState } = useBuMove();
  const [category, setCategory] = useState('Trip issue');
  const [tripCode, setTripCode] = useState('');
  const [message, setMessage] = useState('');

  const handleSubmit = async () => {
    if (!message.trim()) return;
    await apiFetch('/api/tickets', {
      method: 'POST',
      body: JSON.stringify({ category, tripCode: tripCode || 'General', message }),
    }).catch(() => {});
    setMessage('');
    setTripCode('');
    await refreshState();
    Alert.alert('Submitted', 'Support request sent to BU Move Dispatch.');
  };

  return (
    <SafeAreaView style={styles.page}>
      <ScrollView>
        <Text style={styles.h1}>Help & safety</Text>
        <Text style={styles.sub}>Babcock University Campus Transport Desk</Text>

        <View style={styles.securityBox}>
          <View style={{ flex: 1 }}>
            <Text style={{ color: '#FFFFFF', fontWeight: '700', fontSize: 13 }}>
              BU Campus Security
            </Text>
            <Text style={{ color: '#D1D5DB', fontSize: 11, marginTop: 2 }}>
              24/7 rapid response within Ilishan-Remo campus
            </Text>
          </View>
          <TouchableOpacity
            style={styles.callDeskBtn}
            onPress={() =>
              Alert.alert('BU Campus Security', 'Campus Security Desk notified (+234 800 286 683)')
            }
          >
            <Text style={{ fontWeight: '700', fontSize: 12, color: '#0A0A0A' }}>Call Desk</Text>
          </TouchableOpacity>
        </View>

        <View style={[styles.card, { marginTop: 16 }]}>
          <Text style={styles.rowTitle}>Report a ride issue</Text>
          <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap', marginTop: 10 }}>
            {['Trip issue', 'Lost item check', 'Driver feedback', 'Fare question'].map((cat) => (
              <TouchableOpacity
                key={cat}
                style={[styles.chip, category === cat && styles.chipActive]}
                onPress={() => setCategory(cat)}
              >
                <Text style={[styles.chipText, category === cat && { color: '#FFFFFF' }]}>
                  {cat}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <TextInput
            style={styles.input}
            value={tripCode}
            onChangeText={setTripCode}
            placeholder="Trip code (optional, e.g. BU-10482)"
          />
          <TextInput
            style={[styles.input, { height: 84, textAlignVertical: 'top' }]}
            value={message}
            onChangeText={setMessage}
            placeholder="Tell BU Move admin what happened..."
            multiline
          />

          <TouchableOpacity style={styles.primaryBtn} onPress={handleSubmit}>
            <Text style={styles.primaryBtnText}>Send to BU Move Admin</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

export function ProfileScreen() {
  const { state, apiFetch, refreshState, signOut } = useBuMove();
  const { profile, locations } = state;

  const [showEdit, setShowEdit] = useState(false);
  const [nameInput, setNameInput] = useState(profile.name);
  const [hallInput, setHallInput] = useState(profile.hall);
  const [phoneInput, setPhoneInput] = useState(profile.phone);
  const [showAddPlace, setShowAddPlace] = useState(false);
  const [placeLabel, setPlaceLabel] = useState('');
  const [showAddContact, setShowAddContact] = useState(false);
  const [contactName, setContactName] = useState('');
  const [contactPhone, setContactPhone] = useState('');

  const saveProfile = async () => {
    const phone = phoneInput.trim();
    if (!isValidPhoneNumber(phone)) {
      Alert.alert('Invalid phone number', 'Enter a valid phone number.');
      return;
    }
    try {
      const response = await apiFetch('/api/student', {
        method: 'PATCH',
        body: JSON.stringify({ name: nameInput, hall: hallInput, phone }),
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(body.error || 'Unable to update your profile.');
      }
      setShowEdit(false);
      await refreshState();
    } catch (error) {
      Alert.alert(
        'Unable to update profile',
        error instanceof Error ? error.message : 'Please try again.',
      );
    }
  };

  const togglePreferredPayment = async () => {
    const next = profile.preferredPayment === 'Cash' ? 'Campus Wallet' : 'Cash';
    await apiFetch('/api/student', {
      method: 'PATCH',
      body: JSON.stringify({ preferredPayment: next }),
    }).catch(() => {});
    await refreshState();
  };

  const addSavedPlace = async () => {
    if (!placeLabel.trim()) return;
    const loc = locations[2] ?? locations[0];
    const next = [
      ...profile.savedPlaces,
      {
        id: `sp-${Date.now()}`,
        label: placeLabel.trim(),
        locationId: loc.id,
        locationName: loc.name,
        subtitle: 'Campus stop',
        icon: 'pin' as const,
      },
    ];
    await apiFetch('/api/student', {
      method: 'PATCH',
      body: JSON.stringify({ savedPlaces: next }),
    }).catch(() => {});
    setPlaceLabel('');
    setShowAddPlace(false);
    await refreshState();
  };

  const addTrustedContact = async () => {
    if (!contactName.trim() || !contactPhone.trim()) return;
    const next = [
      ...profile.trustedContacts,
      {
        id: `tc-${Date.now()}`,
        name: contactName.trim(),
        phone: contactPhone.trim(),
        relationship: 'Campus contact',
      },
    ];
    await apiFetch('/api/student', {
      method: 'PATCH',
      body: JSON.stringify({ trustedContacts: next }),
    }).catch(() => {});
    setContactName('');
    setContactPhone('');
    setShowAddContact(false);
    await refreshState();
  };

  return (
    <SafeAreaView style={styles.page}>
      <ScrollView>
        <View style={styles.between}>
          <Text style={styles.h1}>Your profile</Text>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <TouchableOpacity
              style={styles.iconCircle}
              accessibilityRole="button"
              accessibilityLabel="Sign out"
              onPress={() =>
                Alert.alert('Sign out?', 'You will need to sign in again to use BU Move.', [
                  { text: 'Cancel', style: 'cancel' },
                  {
                    text: 'Sign out',
                    style: 'destructive',
                    onPress: () => signOut().catch((error: unknown) =>
                      Alert.alert('Unable to sign out', error instanceof Error ? error.message : 'Please try again.')
                    ),
                  },
                ])
              }
            >
              <LogOut color="#374151" size={16} />
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.iconCircle}
              accessibilityRole="button"
              accessibilityLabel="Edit profile"
              onPress={() => {
                setNameInput(profile.name);
                setHallInput(profile.hall);
                setPhoneInput(profile.phone);
                setShowEdit(true);
              }}
            >
              <SlidersHorizontal color="#374151" size={16} />
            </TouchableOpacity>
          </View>
        </View>

        <View style={[styles.card, { marginTop: 16 }]}>
          <View style={styles.between}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <View style={styles.avatarBox}>
                <GraduationCap color="#FFFFFF" size={24} />
              </View>
              <View>
                <Text style={styles.h2}>{profile.name}</Text>
                <Text style={styles.rowSub}>{profile.email}</Text>
                <Text style={styles.rowSub}>{profile.phone || 'Add a phone number'}</Text>
                <Text style={styles.rowSub}>{profile.hall}</Text>
              </View>
            </View>
            <TouchableOpacity
              onPress={() => {
                setNameInput(profile.name);
                setHallInput(profile.hall);
                setPhoneInput(profile.phone);
                setShowEdit(true);
              }}
            >
              <Text style={styles.rowTitle}>Edit</Text>
            </TouchableOpacity>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 12 }}>
            <ShieldCheck color="#059669" size={16} />
            <Text style={styles.rowSub}>Verified Babcock student</Text>
          </View>
        </View>

        <View style={[styles.between, { marginTop: 20 }]}>
          <Text style={styles.sectionCaps}>PAYMENT PREFERENCE</Text>
          <TouchableOpacity onPress={togglePreferredPayment}>
            <Text style={styles.rowTitle}>Switch</Text>
          </TouchableOpacity>
        </View>
        <View style={styles.card}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Banknote color="#374151" size={16} />
            <Text style={styles.rowTitle}>{profile.preferredPayment}</Text>
          </View>
        </View>

        <View style={[styles.between, { marginTop: 20 }]}>
          <Text style={styles.sectionCaps}>SAVED PLACES</Text>
          <TouchableOpacity onPress={() => setShowAddPlace(true)}>
            <Plus color="#0A0A0A" size={16} />
          </TouchableOpacity>
        </View>
        {profile.savedPlaces.map((p) => (
          <View key={p.id} style={styles.card}>
            <Text style={styles.rowTitle}>{p.label}</Text>
            <Text style={styles.rowSub}>{p.locationName}</Text>
          </View>
        ))}

        <View style={[styles.between, { marginTop: 20 }]}>
          <Text style={styles.sectionCaps}>TRUSTED CONTACTS</Text>
          <TouchableOpacity onPress={() => setShowAddContact(true)}>
            <Plus color="#0A0A0A" size={16} />
          </TouchableOpacity>
        </View>
        {profile.trustedContacts.map((c) => (
          <View key={c.id} style={styles.card}>
            <Text style={styles.rowTitle}>{c.name}</Text>
            <Text style={styles.rowSub}>
              {c.relationship} · {c.phone}
            </Text>
          </View>
        ))}
      </ScrollView>

      <Modal visible={showEdit} transparent animationType="slide">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.between}>
              <Text style={styles.h2}>Edit profile</Text>
              <TouchableOpacity onPress={() => setShowEdit(false)}>
                <X color="#0A0A0A" size={20} />
              </TouchableOpacity>
            </View>
            <TextInput style={styles.input} value={nameInput} onChangeText={setNameInput} placeholder="Name" />
            <TextInput style={styles.input} value={hallInput} onChangeText={setHallInput} placeholder="Hall" />
            <TextInput
              style={styles.input}
              value={phoneInput}
              onChangeText={setPhoneInput}
              placeholder="Phone number"
              keyboardType="phone-pad"
              autoComplete="tel"
            />
            <TouchableOpacity style={styles.primaryBtn} onPress={saveProfile}>
              <Text style={styles.primaryBtnText}>Save changes</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <Modal visible={showAddPlace} transparent animationType="slide">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.between}>
              <Text style={styles.h2}>Add saved place</Text>
              <TouchableOpacity onPress={() => setShowAddPlace(false)}>
                <X color="#0A0A0A" size={20} />
              </TouchableOpacity>
            </View>
            <TextInput
              style={styles.input}
              value={placeLabel}
              onChangeText={setPlaceLabel}
              placeholder="Label (e.g. Faculty, Chapel)"
            />
            <TouchableOpacity style={styles.primaryBtn} onPress={addSavedPlace}>
              <Text style={styles.primaryBtnText}>Save place</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <Modal visible={showAddContact} transparent animationType="slide">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.between}>
              <Text style={styles.h2}>Add trusted contact</Text>
              <TouchableOpacity onPress={() => setShowAddContact(false)}>
                <X color="#0A0A0A" size={20} />
              </TouchableOpacity>
            </View>
            <TextInput style={styles.input} value={contactName} onChangeText={setContactName} placeholder="Full Name" />
            <TextInput style={styles.input} value={contactPhone} onChangeText={setContactPhone} placeholder="+234 800..." />
            <TouchableOpacity style={styles.primaryBtn} onPress={addTrustedContact}>
              <Text style={styles.primaryBtnText}>Add Contact</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#FFFFFF', padding: 20, marginTop: 35 },
  h1: { fontSize: 24, fontWeight: '700', color: '#0A0A0A' },
  h2: { fontSize: 18, fontWeight: '700', color: '#0A0A0A' },
  sub: { fontSize: 12, color: '#6B7280', marginTop: 4 },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  card: {
    marginTop: 10,
    backgroundColor: '#F9FAFB',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 16,
    padding: 14,
  },
  cardFooter: { marginTop: 10, paddingTop: 8, borderTopWidth: 1, borderColor: '#E5E7EB' },
  rowTitle: { fontSize: 13, fontWeight: '700', color: '#0A0A0A' },
  rowSub: { fontSize: 11, color: '#6B7280', marginTop: 2 },
  statusText: { fontSize: 11, fontWeight: '700', textTransform: 'capitalize', color: '#0A0A0A' },
  rebookText: { fontSize: 12, fontWeight: '700', color: '#0A0A0A' },
  securityBox: {
    marginTop: 16,
    backgroundColor: '#0A0A0A',
    borderRadius: 16,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  callDeskBtn: { backgroundColor: '#FFFFFF', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 10 },
  chip: { borderWidth: 1, borderColor: '#E5E7EB', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 },
  chipActive: { backgroundColor: '#0A0A0A', borderColor: '#0A0A0A' },
  chipText: { fontSize: 11, fontWeight: '600', color: '#111827' },
  input: {
    marginTop: 10,
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    backgroundColor: '#FFFFFF',
  },
  primaryBtn: { marginTop: 14, backgroundColor: '#0A0A0A', borderRadius: 12, paddingVertical: 14, alignItems: 'center' },
  primaryBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 13 },
  avatarBox: { width: 48, height: 48, borderRadius: 16, backgroundColor: '#0A0A0A', alignItems: 'center', justifyContent: 'center' },
  iconCircle: { width: 36, height: 36, borderRadius: 18, backgroundColor: '#F3F4F6', alignItems: 'center', justifyContent: 'center' },
  sectionCaps: { fontSize: 11, fontWeight: '700', color: '#6B7280' },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
  modalCard: { backgroundColor: '#FFFFFF', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20 },
});
