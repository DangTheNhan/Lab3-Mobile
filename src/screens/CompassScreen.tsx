import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Animated,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import NativeCompassModule, {
  type CompassAvailability,
  type CompassHeadingEvent,
} from '../../specs/NativeCompassModule';

interface CompassScreenProps {
  onBack: () => void;
}

const MAJOR_DEGREES = [0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330];
const ALL_TICKS = Array.from({ length: 36 }, (_, index) => index * 10);
const TEST_ANGLES = [0, 45, 90, 180, 260, 315];

export function CompassScreen({ onBack }: CompassScreenProps) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();

  const [availability, setAvailability] = useState<CompassAvailability | null>(
    null,
  );
  const [heading, setHeading] = useState<CompassHeadingEvent>({
    azimuth: 0,
    rawAzimuth: 0,
    pitch: 0,
    roll: 0,
    direction: 'N',
    magneticField: { x: 0, y: 0, z: 0, magnitude: 0 },
    accuracy: 0,
    isMock: false,
  });
  const [isTestMode, setIsTestMode] = useState(false);

  const animatedAngle = useRef(new Animated.Value(0)).current;
  const continuousAngleRef = useRef(0);

  const animateToAzimuth = useCallback(
    (targetAzimuth: number) => {
      const current = continuousAngleRef.current;
      const normalizedCurrent = ((current % 360) + 360) % 360;
      let delta = targetAzimuth - normalizedCurrent;
      if (delta > 180) {
        delta -= 360;
      }
      if (delta < -180) {
        delta += 360;
      }
      const nextAngle = current + delta;
      continuousAngleRef.current = nextAngle;

      Animated.timing(animatedAngle, {
        toValue: nextAngle,
        duration: 90,
        useNativeDriver: true,
      }).start();
    },
    [animatedAngle],
  );

  useEffect(() => {
    let mounted = true;
    const subscription = NativeCompassModule.onHeadingChanged(event => {
      if (!mounted) {
        return;
      }
      setHeading(event);
      animateToAzimuth(event.azimuth);
    });

    (async () => {
      const info = await NativeCompassModule.getSensorAvailability();
      if (!mounted) {
        return;
      }
      setAvailability(info);
      await NativeCompassModule.startCompass();
      const updated = await NativeCompassModule.getSensorAvailability();
      if (mounted) {
        setAvailability(updated);
      }
    })();

    return () => {
      mounted = false;
      subscription.remove();
      NativeCompassModule.clearMockHeading();
      NativeCompassModule.stopCompass();
    };
  }, [animateToAzimuth]);

  const selectTestAngle = (angle: number) => {
    setIsTestMode(true);
    NativeCompassModule.setMockHeading(angle);
  };

  const resetToLiveSensor = () => {
    setIsTestMode(false);
    NativeCompassModule.clearMockHeading();
  };

  const outerSize = Math.min(width - 28, 336);
  const dialSize = Math.round(outerSize * 0.72);
  const innerHubSize = Math.round(dialSize * 0.56);
  const dialRadius = dialSize / 2;
  const labelRadius = dialRadius - 36;
  const dotOrbitRadius = innerHubSize / 2 + 12;

  const pointerRotation = animatedAngle.interpolate({
    inputRange: [-3600, 3600],
    outputRange: ['-3600deg', '3600deg'],
  });

  const displayDegree = Math.round(heading.azimuth) % 360;
  const sensorReady = Boolean(
    availability?.hasMagnetometer && availability?.hasAccelerometer,
  );

  return (
    <View style={styles.root}>
      <View style={[styles.headerRow, { paddingTop: insets.top + 12 }]}>
        <Pressable
          style={styles.curvedBackTab}
          onPress={onBack}
          accessibilityLabel="Go back">
          <Text style={styles.curvedBackArrow}>‹</Text>
        </Pressable>
        <Text style={styles.screenTitle}>Compass</Text>
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: insets.bottom + 24 },
        ]}
        showsVerticalScrollIndicator={false}>
        <View
          style={[
            styles.outerHalo,
            {
              width: outerSize,
              height: outerSize,
              borderRadius: outerSize / 2,
            },
          ]}>
          <View style={styles.cardinalTop}>
            <Text style={[styles.cardinalText, styles.northText]}>N</Text>
            <View style={[styles.cardinalTickVertical, styles.northTick]} />
          </View>

          <View style={styles.cardinalRight}>
            <View style={[styles.cardinalTickHorizontal, styles.eastWestTick]} />
            <Text style={styles.cardinalText}>E</Text>
          </View>

          <View style={styles.cardinalBottom}>
            <View style={[styles.cardinalTickVertical, styles.southTick]} />
            <Text style={styles.cardinalText}>S</Text>
          </View>

          <View style={styles.cardinalLeft}>
            <Text style={styles.cardinalText}>W</Text>
            <View style={[styles.cardinalTickHorizontal, styles.eastWestTick]} />
          </View>

          <View
            style={[
              styles.dialSurface,
              {
                width: dialSize,
                height: dialSize,
                borderRadius: dialSize / 2,
              },
            ]}>
            {ALL_TICKS.map(deg => {
              const isMajor = deg % 30 === 0;
              return (
                <View
                  key={`tick-${deg}`}
                  style={[
                    styles.tickWrapper,
                    {
                      width: dialSize,
                      height: dialSize,
                      transform: [{ rotate: `${deg}deg` }],
                    },
                  ]}>
                  <View
                    style={[
                      styles.tickMark,
                      isMajor ? styles.tickMajor : styles.tickMinor,
                    ]}
                  />
                </View>
              );
            })}

            {MAJOR_DEGREES.map(deg => {
              const rad = ((deg - 90) * Math.PI) / 180;
              const x = dialRadius + labelRadius * Math.cos(rad) - 18;
              const y = dialRadius + labelRadius * Math.sin(rad) - 9;

              return (
                <View
                  key={`deg-${deg}`}
                  style={[
                    styles.degreeLabelBox,
                    {
                      left: x,
                      top: y,
                      transform: [{ rotate: `${deg}deg` }],
                    },
                  ]}>
                  <Text
                    style={[
                      styles.degreeLabelText,
                      deg === 0 && styles.degreeZeroText,
                    ]}>
                    {deg}°
                  </Text>
                </View>
              );
            })}

            <Animated.View
              style={[
                styles.rotatingPointerLayer,
                {
                  width: dialSize,
                  height: dialSize,
                  transform: [{ rotate: pointerRotation }],
                },
              ]}>
              <View
                style={[
                  styles.needleLine,
                  {
                    top: dialRadius - dotOrbitRadius - 14,
                  },
                ]}
              />
              <View
                style={[
                  styles.orangeDotOuter,
                  {
                    top: dialRadius - dotOrbitRadius - 10,
                  },
                ]}>
                <View style={styles.orangeDotInner} />
              </View>
            </Animated.View>

            <View
              style={[
                styles.centerHub,
                {
                  width: innerHubSize,
                  height: innerHubSize,
                  borderRadius: innerHubSize / 2,
                },
              ]}>
              <Text style={styles.centerDegree}>{displayDegree}°</Text>
              <Text style={styles.centerDirection}>{heading.direction}</Text>
            </View>
          </View>
        </View>

        <View style={styles.telemetryCard}>
          <View style={styles.telemetryHeader}>
            <Text style={styles.telemetryTitle}>Sensor Data</Text>
            <View
              style={[
                styles.modeBadge,
                heading.isMock ? styles.modeBadgeMock : styles.modeBadgeLive,
              ]}>
              <Text style={styles.modeBadgeText}>
                {heading.isMock
                  ? 'TEST'
                  : sensorReady
                  ? 'LIVE'
                  : 'UNAVAILABLE'}
              </Text>
            </View>
          </View>

          <View style={styles.metricsRow}>
            <View style={styles.metricBox}>
              <Text style={styles.metricLabel}>X</Text>
              <Text style={styles.metricValue}>
                {heading.magneticField.x.toFixed(1)} µT
              </Text>
            </View>
            <View style={styles.metricBox}>
              <Text style={styles.metricLabel}>Y</Text>
              <Text style={styles.metricValue}>
                {heading.magneticField.y.toFixed(1)} µT
              </Text>
            </View>
            <View style={styles.metricBox}>
              <Text style={styles.metricLabel}>Z</Text>
              <Text style={styles.metricValue}>
                {heading.magneticField.z.toFixed(1)} µT
              </Text>
            </View>
            <View style={styles.metricBox}>
              <Text style={styles.metricLabel}>|B|</Text>
              <Text style={styles.metricValue}>
                {heading.magneticField.magnitude.toFixed(1)} µT
              </Text>
            </View>
          </View>

          <View style={styles.orientationSubRow}>
            <Text style={styles.orientationSubText}>
              Pitch: {heading.pitch.toFixed(1)}° • Roll:{' '}
              {heading.roll.toFixed(1)}°
            </Text>
            {isTestMode ? (
              <Pressable onPress={resetToLiveSensor}>
                <Text style={styles.resumeSensorLink}>Use Sensor</Text>
              </Pressable>
            ) : null}
          </View>

          <Text style={styles.presetHeading}>Test Heading</Text>
          <View style={styles.presetRow}>
            {TEST_ANGLES.map(angle => (
              <Pressable
                key={angle}
                style={[
                  styles.presetBtn,
                  heading.isMock &&
                    Math.round(heading.azimuth) === angle &&
                    styles.presetBtnActive,
                ]}
                onPress={() => selectTestAngle(angle)}>
                <Text
                  style={[
                    styles.presetBtnText,
                    heading.isMock &&
                      Math.round(heading.azimuth) === angle &&
                      styles.presetBtnTextActive,
                  ]}>
                  {angle}°
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#F5F7FC',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingBottom: 14,
    minHeight: 68,
    position: 'relative',
  },
  curvedBackTab: {
    position: 'absolute',
    left: 0,
    bottom: 6,
    width: 38,
    height: 44,
    backgroundColor: '#3B404E',
    borderTopRightRadius: 22,
    borderBottomRightRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
  },
  curvedBackArrow: {
    color: '#FFFFFF',
    fontSize: 26,
    lineHeight: 28,
    fontWeight: '600',
    marginRight: 3,
  },
  screenTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: '#343A46',
    letterSpacing: 0.3,
  },
  scrollContent: {
    alignItems: 'center',
    paddingTop: 14,
    paddingHorizontal: 16,
  },
  outerHalo: {
    backgroundColor: '#FAFBFD',
    borderWidth: 1,
    borderColor: '#E8EEF8',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    elevation: 2,
    marginBottom: 24,
  },
  cardinalTop: {
    position: 'absolute',
    top: 8,
    alignItems: 'center',
  },
  cardinalBottom: {
    position: 'absolute',
    bottom: 8,
    alignItems: 'center',
  },
  cardinalLeft: {
    position: 'absolute',
    left: 10,
    flexDirection: 'row',
    alignItems: 'center',
  },
  cardinalRight: {
    position: 'absolute',
    right: 10,
    flexDirection: 'row',
    alignItems: 'center',
  },
  cardinalText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#4B5563',
  },
  northText: {
    color: '#DC2626',
    fontWeight: '700',
  },
  cardinalTickVertical: {
    width: 2,
    height: 12,
    marginVertical: 3,
    borderRadius: 1,
  },
  cardinalTickHorizontal: {
    width: 12,
    height: 2,
    marginHorizontal: 4,
    borderRadius: 1,
  },
  northTick: {
    backgroundColor: '#EF4444',
  },
  southTick: {
    backgroundColor: '#EF4444',
  },
  eastWestTick: {
    backgroundColor: '#F97316',
  },
  dialSurface: {
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#E9EEF6',
    elevation: 6,
    position: 'relative',
  },
  tickWrapper: {
    position: 'absolute',
    alignItems: 'center',
  },
  tickMark: {
    marginTop: 8,
    borderRadius: 1,
  },
  tickMajor: {
    width: 2,
    height: 11,
    backgroundColor: '#9CA3AF',
  },
  tickMinor: {
    width: 1.2,
    height: 6,
    backgroundColor: '#D1D5DB',
  },
  degreeLabelBox: {
    position: 'absolute',
    width: 36,
    height: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  degreeLabelText: {
    fontSize: 10,
    fontWeight: '600',
    color: '#4B5563',
  },
  degreeZeroText: {
    color: '#1F2937',
    fontWeight: '800',
  },
  rotatingPointerLayer: {
    position: 'absolute',
    alignItems: 'center',
  },
  needleLine: {
    position: 'absolute',
    width: 3,
    height: 14,
    borderRadius: 2,
    backgroundColor: '#F97316',
  },
  orangeDotOuter: {
    position: 'absolute',
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: 'rgba(249, 115, 22, 0.28)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  orangeDotInner: {
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: '#F97316',
    borderWidth: 1.5,
    borderColor: '#FDBA74',
  },
  centerHub: {
    backgroundColor: '#F9FBFF',
    borderWidth: 3,
    borderColor: '#EBF1FA',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
  },
  centerDegree: {
    fontSize: 34,
    fontWeight: '700',
    color: '#464C59',
    includeFontPadding: false,
  },
  centerDirection: {
    fontSize: 16,
    fontWeight: '600',
    color: '#6B7280',
    marginTop: 2,
  },
  telemetryCard: {
    width: '100%',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E6EBF3',
  },
  telemetryHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  telemetryTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1E293B',
  },
  modeBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
  },
  modeBadgeLive: {
    backgroundColor: '#DCFCE7',
  },
  modeBadgeMock: {
    backgroundColor: '#FFEDD5',
  },
  modeBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#1E293B',
  },
  metricsRow: {
    flexDirection: 'row',
    gap: 6,
  },
  metricBox: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    paddingVertical: 8,
    paddingHorizontal: 6,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  metricLabel: {
    fontSize: 10,
    color: '#64748B',
    marginBottom: 2,
  },
  metricValue: {
    fontSize: 11,
    fontWeight: '700',
    color: '#0F172A',
  },
  orientationSubRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  orientationSubText: {
    fontSize: 12,
    color: '#64748B',
  },
  resumeSensorLink: {
    fontSize: 12,
    fontWeight: '700',
    color: '#2563EB',
  },
  presetHeading: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748B',
    marginTop: 12,
    marginBottom: 8,
  },
  presetRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  presetBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
  },
  presetBtnActive: {
    backgroundColor: '#F97316',
  },
  presetBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
  },
  presetBtnTextActive: {
    color: '#FFFFFF',
  },
});
