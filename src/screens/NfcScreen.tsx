import React, { useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import NativeNfcModule, {
  type NfcStatus,
  type NfcTagEvent,
} from '../../specs/NativeNfcModule';

interface NfcScreenProps {
  onBack: () => void;
  nfcStatus: NfcStatus | null;
  latestTag: NfcTagEvent | null;
  history: NfcTagEvent[];
  lastError: string | null;
  onRefreshStatus: () => Promise<void>;
  onClearHistory: () => void;
}

type MockRecordKind = 'text' | 'uri' | 'mime';

const SAMPLE_DATA: Array<{
  label: string;
  kind: MockRecordKind;
  value: string;
}> = [
  {
    label: 'Text',
    kind: 'text',
    value: 'Hello NFC Tag',
  },
  {
    label: 'URL',
    kind: 'uri',
    value: 'https://developer.android.com/develop/connectivity/nfc/nfc',
  },
  {
    label: 'JSON',
    kind: 'mime',
    value: '{"id":101,"name":"NFC Demo"}',
  },
];

export function NfcScreen({
  onBack,
  nfcStatus,
  latestTag,
  history,
  lastError,
  onRefreshStatus,
  onClearHistory,
}: NfcScreenProps) {
  const insets = useSafeAreaInsets();
  const [recordKind, setRecordKind] = useState<MockRecordKind>('text');
  const [mockPayload, setMockPayload] = useState('Hello NFC Tag');
  const [isSimulating, setIsSimulating] = useState(false);

  const toggleListening = async () => {
    if (nfcStatus?.isListening) {
      await NativeNfcModule.stopListening();
    } else {
      await NativeNfcModule.startListening();
    }
    await onRefreshStatus();
  };

  const triggerMockTag = async () => {
    setIsSimulating(true);
    try {
      await NativeNfcModule.simulateMockNdefRecord(mockPayload, recordKind);
    } finally {
      setIsSimulating(false);
    }
  };

  const formatTime = (timestamp: number) => {
    return new Date(timestamp).toLocaleTimeString();
  };

  return (
    <View style={styles.root}>
      <View style={[styles.topBar, { paddingTop: insets.top + 10 }]}>
        <Pressable style={styles.backButton} onPress={onBack}>
          <Text style={styles.backArrow}>‹</Text>
          <Text style={styles.backLabel}>Back</Text>
        </Pressable>
        <Text style={styles.headerTitle}>NFC Reader</Text>
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.content,
          { paddingBottom: insets.bottom + 24 },
        ]}>
        <View style={styles.card}>
          <View style={styles.rowBetween}>
            <Text style={styles.sectionTitle}>NFC Status</Text>
            <Pressable
              style={[
                styles.pillButton,
                nfcStatus?.isListening
                  ? styles.pillButtonActive
                  : styles.pillButtonIdle,
              ]}
              onPress={toggleListening}>
              <Text style={styles.pillButtonText}>
                {nfcStatus?.isListening ? 'Stop' : 'Start'}
              </Text>
            </Pressable>
          </View>

          <View style={styles.statusGrid}>
            <View style={styles.statusItem}>
              <Text style={styles.statusItemLabel}>Hardware</Text>
              <Text style={styles.statusItemValue}>
                {nfcStatus?.isSupported ? 'Yes' : 'No'}
              </Text>
            </View>
            <View style={styles.statusItem}>
              <Text style={styles.statusItemLabel}>Enabled</Text>
              <Text style={styles.statusItemValue}>
                {nfcStatus?.isEnabled ? 'On' : 'Off'}
              </Text>
            </View>
            <View style={styles.statusItem}>
              <Text style={styles.statusItemLabel}>Listener</Text>
              <Text style={styles.statusItemValue}>
                {nfcStatus?.isListening ? 'Active' : 'Stopped'}
              </Text>
            </View>
          </View>

          <View style={styles.tapArea}>
            <Text style={styles.tapHeadline}>
              {nfcStatus?.isListening
                ? 'Waiting for NFC Tag'
                : 'NFC Listener Stopped'}
            </Text>
            <Text style={styles.tapSub}>
              Hold a tag near the back of the device or simulate a mock NDEF
              record below.
            </Text>
          </View>

          {lastError ? (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{lastError}</Text>
            </View>
          ) : null}
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Mock NDEF Record</Text>

          <View style={styles.kindRow}>
            {(['text', 'uri', 'mime'] as MockRecordKind[]).map(kind => (
              <Pressable
                key={kind}
                style={[
                  styles.kindChip,
                  recordKind === kind && styles.kindChipSelected,
                ]}
                onPress={() => setRecordKind(kind)}>
                <Text
                  style={[
                    styles.kindChipText,
                    recordKind === kind && styles.kindChipTextSelected,
                  ]}>
                  {kind.toUpperCase()}
                </Text>
              </Pressable>
            ))}
          </View>

          <View style={styles.presetRow}>
            {SAMPLE_DATA.map(item => (
              <Pressable
                key={item.label}
                style={styles.presetChip}
                onPress={() => {
                  setRecordKind(item.kind);
                  setMockPayload(item.value);
                }}>
                <Text style={styles.presetChipText}>{item.label}</Text>
              </Pressable>
            ))}
          </View>

          <TextInput
            style={styles.input}
            value={mockPayload}
            onChangeText={setMockPayload}
            placeholder="Enter payload text..."
            placeholderTextColor="#94A3B8"
          />

          <Pressable
            style={({ pressed }) => [
              styles.simulateBtn,
              pressed && styles.simulateBtnPressed,
            ]}
            disabled={isSimulating}
            onPress={triggerMockTag}>
            <Text style={styles.simulateBtnText}>
              {isSimulating ? 'Sending...' : 'Simulate Mock Tag'}
            </Text>
          </Pressable>
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Tag Data</Text>
          {!latestTag ? (
            <Text style={styles.emptyText}>No tag scanned yet.</Text>
          ) : (
            <View style={styles.tagContainer}>
              <View style={styles.rowBetween}>
                <Text style={styles.tagIdText}>ID: {latestTag.tagId}</Text>
                <View
                  style={[
                    styles.sourceBadge,
                    latestTag.isMock
                      ? styles.sourceBadgeMock
                      : styles.sourceBadgeHardware,
                  ]}>
                  <Text style={styles.sourceBadgeText}>
                    {latestTag.isMock ? 'MOCK' : 'NFC'}
                  </Text>
                </View>
              </View>

              <Text style={styles.metaLine}>
                {formatTime(latestTag.timestamp)} •{' '}
                {latestTag.techList.join(', ') || 'Unknown'}
              </Text>

              <View style={styles.summaryBox}>
                <Text style={styles.summaryLabel}>Content</Text>
                <Text style={styles.summaryValue}>{latestTag.rawSummary}</Text>
              </View>

              {latestTag.records.map((rec, idx) => (
                <View
                  key={`${latestTag.timestamp}-${idx}`}
                  style={styles.recordCard}>
                  <View style={styles.rowBetween}>
                    <Text style={styles.recordTitle}>
                      Record {idx + 1} ({rec.tnfLabel})
                    </Text>
                    <Text style={styles.recordType}>{rec.recordType}</Text>
                  </View>
                  <Text style={styles.recordPayload}>
                    {rec.payloadText || '(empty)'}
                  </Text>
                  {rec.uri ? (
                    <Text style={styles.recordMeta}>URI: {rec.uri}</Text>
                  ) : null}
                  {rec.mimeType ? (
                    <Text style={styles.recordMeta}>MIME: {rec.mimeType}</Text>
                  ) : null}
                  <Text style={styles.recordHex}>HEX: {rec.payloadHex}</Text>
                </View>
              ))}
            </View>
          )}
        </View>

        {history.length > 0 ? (
          <View style={styles.card}>
            <View style={styles.rowBetween}>
              <Text style={styles.sectionTitle}>
                History ({history.length})
              </Text>
              <Pressable onPress={onClearHistory}>
                <Text style={styles.clearText}>Clear</Text>
              </Pressable>
            </View>
            {history.map((item, index) => (
              <View
                key={`${item.timestamp}-${index}`}
                style={styles.historyItem}>
                <View style={styles.rowBetween}>
                  <Text style={styles.historyTitle}>
                    {item.isMock ? '[Mock]' : '[Tag]'} {item.tagId}
                  </Text>
                  <Text style={styles.historyTime}>
                    {formatTime(item.timestamp)}
                  </Text>
                </View>
                <Text style={styles.historySummary} numberOfLines={2}>
                  {item.rawSummary}
                </Text>
              </View>
            ))}
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#F5F7FB',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 12,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E6EBF3',
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 4,
    paddingRight: 8,
    minWidth: 72,
  },
  backArrow: {
    fontSize: 26,
    lineHeight: 28,
    color: '#1D4ED8',
    marginRight: 4,
    fontWeight: '600',
  },
  backLabel: {
    fontSize: 15,
    color: '#1D4ED8',
    fontWeight: '600',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#182032',
  },
  headerSpacer: {
    minWidth: 72,
  },
  scroll: {
    flex: 1,
  },
  content: {
    padding: 16,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#E6EBF3',
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#182032',
    marginBottom: 10,
  },
  pillButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    marginBottom: 10,
  },
  pillButtonActive: {
    backgroundColor: '#FEE2E2',
  },
  pillButtonIdle: {
    backgroundColor: '#DCFCE7',
  },
  pillButtonText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#1E293B',
  },
  statusGrid: {
    flexDirection: 'row',
    gap: 8,
  },
  statusItem: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  statusItemLabel: {
    fontSize: 11,
    color: '#64748B',
    marginBottom: 2,
  },
  statusItemValue: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
  },
  tapArea: {
    alignItems: 'center',
    marginTop: 14,
    paddingVertical: 14,
    paddingHorizontal: 12,
    backgroundColor: '#F8FAFF',
    borderRadius: 12,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#93C5FD',
  },
  tapHeadline: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1E293B',
    marginBottom: 4,
  },
  tapSub: {
    fontSize: 12,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 18,
  },
  errorBox: {
    marginTop: 12,
    backgroundColor: '#FEF2F2',
    borderRadius: 10,
    padding: 10,
  },
  errorText: {
    color: '#B91C1C',
    fontSize: 12,
  },
  kindRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 10,
  },
  kindChip: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
  },
  kindChipSelected: {
    backgroundColor: '#1D4ED8',
  },
  kindChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
  },
  kindChipTextSelected: {
    color: '#FFFFFF',
  },
  presetRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 10,
  },
  presetChip: {
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
  },
  presetChipText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#1D4ED8',
  },
  input: {
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: '#0F172A',
    backgroundColor: '#FFFFFF',
    marginBottom: 12,
  },
  simulateBtn: {
    backgroundColor: '#2563EB',
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
  },
  simulateBtnPressed: {
    opacity: 0.85,
  },
  simulateBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  emptyText: {
    fontSize: 13,
    color: '#64748B',
  },
  tagContainer: {
    marginTop: 2,
  },
  tagIdText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
  },
  sourceBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  sourceBadgeMock: {
    backgroundColor: '#FEF3C7',
  },
  sourceBadgeHardware: {
    backgroundColor: '#DCFCE7',
  },
  sourceBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#1E293B',
  },
  metaLine: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 4,
    marginBottom: 10,
  },
  summaryBox: {
    backgroundColor: '#EFF6FF',
    borderRadius: 10,
    padding: 12,
    marginBottom: 10,
  },
  summaryLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#1D4ED8',
    marginBottom: 4,
  },
  summaryValue: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
  },
  recordCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginTop: 8,
  },
  recordTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
  },
  recordType: {
    fontSize: 11,
    fontWeight: '700',
    color: '#2563EB',
  },
  recordPayload: {
    fontSize: 13,
    fontWeight: '600',
    color: '#0F172A',
    marginTop: 6,
  },
  recordMeta: {
    fontSize: 12,
    color: '#475569',
    marginTop: 3,
  },
  recordHex: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 6,
    fontFamily: 'monospace',
  },
  clearText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#DC2626',
    marginBottom: 10,
  },
  historyItem: {
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    paddingTop: 10,
    marginTop: 8,
  },
  historyTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#1E293B',
  },
  historyTime: {
    fontSize: 11,
    color: '#64748B',
  },
  historySummary: {
    fontSize: 12,
    color: '#475569',
    marginTop: 2,
  },
});
