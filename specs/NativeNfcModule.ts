import type { CodegenTypes, TurboModule } from 'react-native';
import { TurboModuleRegistry } from 'react-native';

export interface NfcRecordData {
  tnf: number;
  tnfLabel: string;
  recordType: string;
  id: string;
  payloadText: string;
  payloadHex: string;
  uri: string | null;
  mimeType: string | null;
}

export interface NfcTagEvent {
  tagId: string;
  techList: string[];
  isMock: boolean;
  timestamp: number;
  records: NfcRecordData[];
  rawSummary: string;
}

export interface NfcStatus {
  isSupported: boolean;
  isEnabled: boolean;
  isListening: boolean;
}

export interface NfcErrorEvent {
  message: string;
}

export interface Spec extends TurboModule {
  getNfcStatus(): Promise<NfcStatus>;
  startListening(): Promise<boolean>;
  stopListening(): Promise<boolean>;
  simulateMockNdefRecord(
    payloadText: string,
    recordKind: string,
  ): Promise<NfcTagEvent>;
  readonly onNfcTagDetected: CodegenTypes.EventEmitter<NfcTagEvent>;
  readonly onNfcError: CodegenTypes.EventEmitter<NfcErrorEvent>;
}

export default TurboModuleRegistry.getEnforcing<Spec>('NfcModule');
