import React, { useCallback, useEffect, useState } from 'react';
import { StatusBar, StyleSheet, Text, Pressable, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import NativeNfcModule, {
  type NfcStatus,
  type NfcTagEvent,
} from './specs/NativeNfcModule';
import { CompassScreen } from './src/screens/CompassScreen';
import { HomeScreen, type ScreenRoute } from './src/screens/HomeScreen';
import { NfcScreen } from './src/screens/NfcScreen';

export function App() {
  const [route, setRoute] = useState<ScreenRoute>('home');
  const [nfcStatus, setNfcStatus] = useState<NfcStatus | null>(null);
  const [latestTag, setLatestTag] = useState<NfcTagEvent | null>(null);
  const [scanHistory, setScanHistory] = useState<NfcTagEvent[]>([]);
  const [nfcError, setNfcError] = useState<string | null>(null);
  const [showNfcToast, setShowNfcToast] = useState(false);

  const refreshNfcStatus = useCallback(async () => {
    try {
      const status = await NativeNfcModule.getNfcStatus();
      setNfcStatus(status);
    } catch (err) {
      setNfcError(String(err));
    }
  }, []);

  useEffect(() => {
    const tagSub = NativeNfcModule.onNfcTagDetected(tag => {
      setNfcError(null);
      setLatestTag(tag);
      setScanHistory(prev => [tag, ...prev].slice(0, 20));
      setShowNfcToast(true);
    });

    const errSub = NativeNfcModule.onNfcError(err => {
      setNfcError(err.message);
    });

    (async () => {
      await NativeNfcModule.startListening();
      await refreshNfcStatus();
    })();

    return () => {
      tagSub.remove();
      errSub.remove();
      NativeNfcModule.stopListening();
    };
  }, [refreshNfcStatus]);

  useEffect(() => {
    if (!showNfcToast) return;
    const timer = setTimeout(() => setShowNfcToast(false), 3500);
    return () => clearTimeout(timer);
  }, [showNfcToast]);

  return (
    <SafeAreaProvider>
      <StatusBar barStyle="dark-content" />
      <View style={styles.container}>
        {route === 'home' && (
          <HomeScreen
            onNavigate={setRoute}
            nfcStatus={nfcStatus}
            latestTag={latestTag}
            scanCount={scanHistory.length}
          />
        )}

        {route === 'nfc' && (
          <NfcScreen
            onBack={() => setRoute('home')}
            nfcStatus={nfcStatus}
            latestTag={latestTag}
            history={scanHistory}
            lastError={nfcError}
            onRefreshStatus={refreshNfcStatus}
            onClearHistory={() => {
              setScanHistory([]);
              setLatestTag(null);
            }}
          />
        )}

        {route === 'compass' && (
          <CompassScreen onBack={() => setRoute('home')} />
        )}

        {showNfcToast && latestTag && route !== 'nfc' ? (
          <Pressable
            style={styles.toast}
            onPress={() => {
              setShowNfcToast(false);
              setRoute('nfc');
            }}>
            <Text style={styles.toastTitle}>
              NFC Tag Detected ({latestTag.tagId})
            </Text>
            <Text style={styles.toastBody} numberOfLines={1}>
              {latestTag.rawSummary} • Tap to view
            </Text>
          </Pressable>
        ) : null}
      </View>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  toast: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 24,
    backgroundColor: '#1E293B',
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 12,
    elevation: 6,
  },
  toastTitle: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 2,
  },
  toastBody: {
    color: '#CBD5E1',
    fontSize: 12,
  },
});

export default App;
