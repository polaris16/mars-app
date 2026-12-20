import { useIsFocused } from 'expo-router';
import { Mic } from 'lucide-react-native';
import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

import { ContentSurface } from '@/components/ui/common/content-surface';
import { DarkButton } from '@/components/ui/common/dark-button';
import { useAccessibility } from '@/hooks/use-accessibility';
import { createStyles } from '@/hooks/use-theme';
import { Typography } from '@/constants/typography';

const WAVE_HEIGHTS = [12, 23, 16, 32, 20, 42, 28, 18, 34, 48, 30, 20, 38, 26, 16, 30, 44, 24, 14, 26, 18, 10];

/** Stays an opaque content surface; only the motion, rim light and shadow borrow from Liquid Glass. */
export function HomeHeroCard({ onRecord }: { onRecord: () => void }) {
  const styles = useStyles();
  const { reduceMotion, highContrast } = useAccessibility();
  const animate = useIsFocused() && !reduceMotion;
  const phase = useSharedValue(0);
  const energy = useSharedValue(0);
  const press = useSharedValue(0);

  useEffect(() => {
    if (!animate) {
      cancelAnimation(phase);
      cancelAnimation(energy);
      energy.set(0);
      return;
    }
    phase.set(withRepeat(withTiming(phase.get() + 1, { duration: 2800, easing: Easing.linear }), -1, false));
    energy.set(withTiming(1, { duration: 800 }));
  }, [animate, phase, energy]);

  const cardStyle = useAnimatedStyle(() => ({
    transform: [{ scale: 1 - 0.015 * press.get() }],
  }));
  const shadowStyle = useAnimatedStyle(() => ({
    opacity: 1,
    transform: [{ scaleX: 1 - 0.03 * press.get() }],
  }));

  return (
    <View style={styles.stage}>
      <Animated.View pointerEvents="none" style={[styles.groundShadow, shadowStyle]} />
      <Animated.View style={cardStyle}>
        <ContentSurface style={styles.card}>
          {!highContrast && <View pointerEvents="none" style={styles.sheen} />}
          <Text dynamicTypeRamp="title1" style={styles.title}>用声音，{'\n'}收藏生活</Text>
          <Text dynamicTypeRamp="subheadline" style={styles.description}>不必准备，让想说的话自然发生</Text>
          <View accessible={false} style={styles.wave}>
            {WAVE_HEIGHTS.map((height, index) => (
              <WaveBar
                key={index}
                index={index}
                height={height}
                phase={phase}
                energy={energy}
              />
            ))}
          </View>
          <DarkButton
            size="large"
            label="说两句"
            leadingIcon={Mic}
            accessibilityLabel="说两句，开始自由畅聊"
            onPress={onRecord}
            onPressIn={() => {
              if (!reduceMotion) press.set(withSpring(1, { duration: 220, dampingRatio: 1 }));
            }}
            onPressOut={() => press.set(withSpring(0, { duration: 480, dampingRatio: 0.55 }))}
            style={styles.recordAction}
          />
        </ContentSurface>
      </Animated.View>
    </View>
  );
}

function WaveBar({ index, height, phase, energy }: {
  index: number;
  height: number;
  phase: SharedValue<number>;
  energy: SharedValue<number>;
}) {
  const styles = useStyles();
  const barTone = index >= 6 && index <= 15
    ? styles.waveBarCore
    : index >= 3 && index <= 18
      ? styles.waveBarMid
      : styles.waveBarEdge;
  const style = useAnimatedStyle(() => {
    const swing = 0.5 + 0.5 * Math.sin((phase.get() - index / 11) * Math.PI * 2);
    return { transform: [{ scaleY: 1 - 0.3 * energy.get() * swing }] };
  });
  return <Animated.View style={[styles.waveBar, barTone, { height }, style]} />;
}

const useStyles = createStyles((palette, _featureColors, dark) => ({
  stage: { marginBottom: 30 },
  groundShadow: {
    position: 'absolute',
    top: 32,
    right: 20,
    bottom: 12,
    left: 20,
    borderRadius: 28,
    backgroundColor: palette.surface,
    boxShadow: dark ? '0 20px 36px rgba(0, 0, 0, 0.45)' : '0 18px 34px rgba(23, 23, 23, 0.09)',
  },
  card: { padding: 22, borderRadius: 28, boxShadow: '0 2px 8px rgba(23, 23, 23, 0.04)' },
  sheen: {
    ...StyleSheet.absoluteFill,
    borderRadius: 28,
    borderWidth: 1,
    borderTopColor: dark ? 'rgba(255, 255, 255, 0.34)' : 'rgba(255, 255, 255, 0.96)',
    borderLeftColor: dark ? 'rgba(255, 255, 255, 0.22)' : 'rgba(255, 255, 255, 0.88)',
    borderRightColor: dark ? 'rgba(255, 255, 255, 0.14)' : 'rgba(255, 255, 255, 0.58)',
    borderBottomColor: dark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(210, 218, 228, 0.6)',
    boxShadow: dark
      ? '0 0 0 0.5px rgba(255, 255, 255, 0.14), inset 0 1px 1px rgba(255, 255, 255, 0.24)'
      : '0 0 0 0.5px rgba(23, 23, 23, 0.06), inset 0 1px 1px rgba(255, 255, 255, 0.95)',
    backgroundImage: dark
      ? `linear-gradient(155deg, ${palette.accent}33 0%, ${palette.accent}17 45%, ${palette.accent}00 85%)`
      : `linear-gradient(155deg, ${palette.accent}26 0%, ${palette.accent}0F 45%, ${palette.accent}00 85%)`,
  },
  title: { ...Typography.title1, color: palette.foreground },
  description: { ...Typography.subhead, color: palette.mutedForeground, marginTop: 9 },
  wave: { flexDirection: 'row', height: 76, alignItems: 'center', justifyContent: 'space-between', marginTop: 12, gap: 4 },
  waveBar: { width: 4, borderRadius: 3 },
  waveBarCore: { backgroundColor: palette.accent },
  waveBarMid: { backgroundColor: `${palette.accent}${dark ? 'B3' : 'A6'}` },
  waveBarEdge: { backgroundColor: `${palette.accent}${dark ? '73' : '66'}` },
  recordAction: { width: '100%', marginTop: 8 },
}));
