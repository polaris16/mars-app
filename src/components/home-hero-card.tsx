import { Ionicons } from '@expo/vector-icons';
import { useIsFocused } from 'expo-router';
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

import { ContentPressable, ContentSurface } from '@/components/content-surface';
import { useGlassAccessibility } from '@/components/ui/liquid-glass';
import { Palette } from '@/constants/colors';
import { Typography } from '@/constants/typography';

const WAVE_HEIGHTS = [12, 23, 16, 32, 20, 42, 28, 18, 34, 48, 30, 20, 38, 26, 16, 30, 44, 24, 14, 26, 18, 10];
const FLOAT_DISTANCE = 4;

/** Stays an opaque content surface; only the motion, rim light and shadow borrow from Liquid Glass. */
export function HomeHeroCard({ onRecord }: { onRecord: () => void }) {
  const { reduceMotion, highContrast } = useGlassAccessibility();
  const animate = useIsFocused() && !reduceMotion;
  const lift = useSharedValue(0);
  const phase = useSharedValue(0);
  const energy = useSharedValue(0);
  const press = useSharedValue(0);

  useEffect(() => {
    if (!animate) {
      cancelAnimation(lift);
      cancelAnimation(phase);
      cancelAnimation(energy);
      lift.set(0);
      energy.set(0);
      return;
    }
    lift.set(withRepeat(withTiming(1, { duration: 3600, easing: Easing.inOut(Easing.sin) }), -1, true));
    phase.set(withRepeat(withTiming(phase.get() + 1, { duration: 2800, easing: Easing.linear }), -1, false));
    energy.set(withTiming(1, { duration: 800 }));
  }, [animate, lift, phase, energy]);

  const cardStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: -FLOAT_DISTANCE * lift.get() + 2 * press.get() },
      { scale: 1 - 0.015 * press.get() },
    ],
  }));
  const shadowStyle = useAnimatedStyle(() => ({
    opacity: 1 - 0.35 * lift.get(),
    transform: [{ scaleX: 1 - 0.04 * lift.get() - 0.03 * press.get() }],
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
                color={index > 7 && index < 15 ? Palette.accent : Palette.accentMuted}
                phase={phase}
                energy={energy}
              />
            ))}
          </View>
          <ContentPressable
            tone="dark"
            accessibilityLabel="说两句，开始自由畅聊"
            onPress={onRecord}
            onPressIn={() => {
              if (!reduceMotion) press.set(withSpring(1, { duration: 220, dampingRatio: 1 }));
            }}
            onPressOut={() => press.set(withSpring(0, { duration: 480, dampingRatio: 0.55 }))}
            style={styles.recordAction}
            surfaceStyle={styles.recordButton}
          >
            <Ionicons name="mic-outline" size={21} color={Palette.primaryForeground} />
            <Text dynamicTypeRamp="headline" style={styles.recordLabel}>说两句</Text>
          </ContentPressable>
        </ContentSurface>
      </Animated.View>
    </View>
  );
}

function WaveBar({ index, height, color, phase, energy }: {
  index: number;
  height: number;
  color: string;
  phase: SharedValue<number>;
  energy: SharedValue<number>;
}) {
  const style = useAnimatedStyle(() => {
    const swing = 0.5 + 0.5 * Math.sin((phase.get() - index / 11) * Math.PI * 2);
    return { transform: [{ scaleY: 1 - 0.3 * energy.get() * swing }] };
  });
  return <Animated.View style={[styles.waveBar, { height, backgroundColor: color }, style]} />;
}

const styles = StyleSheet.create({
  stage: { marginBottom: 30 },
  groundShadow: {
    position: 'absolute',
    top: 32,
    right: 20,
    bottom: 12,
    left: 20,
    borderRadius: 28,
    backgroundColor: Palette.surface,
    boxShadow: '0 20px 36px rgba(23, 23, 23, 0.1)',
  },
  card: { padding: 22, borderRadius: 28, boxShadow: '0 1px 3px rgba(23, 23, 23, 0.05)' },
  sheen: {
    ...StyleSheet.absoluteFill,
    borderRadius: 28,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.95)',
    backgroundImage: `linear-gradient(160deg, ${Palette.accentSubtle} 0%, ${Palette.accent}00 70%)`,
  },
  title: { ...Typography.title1, color: Palette.foreground },
  description: { ...Typography.subhead, color: Palette.mutedForeground, marginTop: 9 },
  wave: { flexDirection: 'row', height: 76, alignItems: 'center', justifyContent: 'space-between', marginTop: 12, gap: 4 },
  waveBar: { width: 4, borderRadius: 3 },
  recordAction: { width: '100%', marginTop: 8 },
  recordButton: { minHeight: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, paddingHorizontal: 22, paddingVertical: 14, borderRadius: 18 },
  recordLabel: { ...Typography.headline, color: Palette.primaryForeground },
});
