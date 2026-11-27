import React from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { NfcStatus, NfcTagEvent } from '../../specs/NativeNfcModule';

export type ScreenRoute = 'home' | 'nfc' | 'compass';

interface HomeScreenProps {
  onNavigate: (route: ScreenRoute) => void;
  nfcStatus: NfcStatus | null;
  latestTag: NfcTagEvent | null;
  scanCount: number;
}

export function HomeScreen({
  onNavigate,
  nfcStatus,
  latestTag,
  scanCount,
}: HomeScreenProps) {
  const insets = useSafeAreaInsets();

  let nfcStateText = 'Initializing NFC...';
  if (nfcStatus) {
    if (!nfcStatus.isSupported) {
      nfcStateText = 'NFC not supported on this device (Mock mode ready)';
    } else if (!nfcStatus.isEnabled) {
      nfcStateText = 'NFC is turned off in Settings (Mock mode ready)';
    } else {
      nfcStateText = nfcStatus.isListening ? 'NFC listening' : 'NFC paused';
    }
  }

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={[
        styles.content,
        {
          paddingTop: insets.top + 24,
          paddingBottom: insets.bottom + 24,
        },
      ]}>
      <Text style={styles.title}>Practice Assignment 3</Text>
      <Text style={styles.subtitle}>Sensors with Turbo Modules</Text>

      <View style={styles.statusRow}>
        <View
          style={[
            styles.statusDot,
            nfcStatus?.isListening ? styles.dotActive : styles.dotIdle,
          ]}
        />
        <Text style={styles.statusText}>{nfcStateText}</Text>
      </View>

      <Pressable
        style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
        onPress={() => onNavigate('nfc')}>
        <View style={styles.cardHeader}>
          <Text style={styles.cardTag}>Exercise 1</Text>
          <Text style={styles.cardAction}>Open</Text>
        </View>
        <Text style={styles.cardTitle}>NFC Reader</Text>
        <Text style={styles.cardDesc}>
          Read NDEF data from NFC tags or test with a mock NDEF record.
        </Text>
        <Text style={styles.cardMeta}>
          Scans: {scanCount}
          {latestTag ? ` • Last ID: ${latestTag.tagId}` : ''}
        </Text>
      </Pressable>

      <Pressable
        style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
        onPress={() => onNavigate('compass')}>
        <View style={styles.cardHeader}>
          <Text style={styles.cardTag}>Exercise 2</Text>
          <Text style={styles.cardAction}>Open</Text>
        </View>
        <Text style={styles.cardTitle}>Compass</Text>
        <Text style={styles.cardDesc}>
          Determine device heading using the magnetometer and accelerometer.
        </Text>
        <Text style={styles.cardMeta}>Screen 1 Compass UI</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#F5F7FB',
  },
  content: {
    paddingHorizontal: 20,
  },
  title: {
    fontSize: 26,
    fontWeight: '700',
    color: '#182032',
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 15,
    color: '#5B657A',
    marginBottom: 18,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 18,
    borderWidth: 1,
    borderColor: '#E5EAF2',
  },
  statusDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
    marginRight: 10,
  },
  dotActive: {
    backgroundColor: '#16A34A',
  },
  dotIdle: {
    backgroundColor: '#F59E0B',
  },
  statusText: {
    fontSize: 13,
    color: '#334155',
    flex: 1,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#E5EAF2',
    elevation: 2,
  },
  cardPressed: {
    opacity: 0.9,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  cardTag: {
    fontSize: 12,
    fontWeight: '700',
    color: '#2563EB',
  },
  cardAction: {
    fontSize: 13,
    fontWeight: '600',
    color: '#2563EB',
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#182032',
    marginBottom: 4,
  },
  cardDesc: {
    fontSize: 13,
    lineHeight: 19,
    color: '#5B657A',
    marginBottom: 10,
  },
  cardMeta: {
    fontSize: 12,
    color: '#64748B',
  },
});
