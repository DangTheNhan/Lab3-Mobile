import type { CodegenTypes, TurboModule } from 'react-native';
import { TurboModuleRegistry } from 'react-native';

export interface MagneticFieldVector {
  x: number;
  y: number;
  z: number;
  magnitude: number;
}

export interface CompassHeadingEvent {
  azimuth: number;
  rawAzimuth: number;
  pitch: number;
  roll: number;
  direction: string;
  magneticField: MagneticFieldVector;
  accuracy: number;
  isMock: boolean;
}

export interface CompassAvailability {
  hasMagnetometer: boolean;
  hasAccelerometer: boolean;
  isListening: boolean;
}

export interface Spec extends TurboModule {
  getSensorAvailability(): Promise<CompassAvailability>;
  startCompass(): Promise<boolean>;
  stopCompass(): Promise<boolean>;
  setMockHeading(azimuth: number): void;
  clearMockHeading(): void;
  readonly onHeadingChanged: CodegenTypes.EventEmitter<CompassHeadingEvent>;
}

export default TurboModuleRegistry.getEnforcing<Spec>('CompassModule');
