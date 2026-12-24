import { useIsFocused } from 'expo-router';
import { Mic } from 'lucide-react-native';
import { useEffect } from 'react';
import { Text, View } from 'react-native';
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

import { DarkButton } from '@/components/ui/common/dark-button';
import { GlassSurface } from '@/components/ui/common/glass-surface';
import { Typography } from '@/constants/typography';
import { useAccessibility } from '@/hooks/use-accessibility';
import { createStyles, usePalette } from '@/hooks/use-theme';

const WAVE_HEIGHTS = [12, 23, 16, 32, 20, 42, 28, 18, 34, 48, 30, 20, 38, 26, 16, 30, 44, 24, 14, 26, 18, 10];

/** Shares the glass edge and shadow of the other glass controls, tinted with the solid `surface` color. */
export function HomeHeroCard({ onRecord }: { onRecord: () => void }) {
  const styles = useStyles();
  const palette = usePalette();
  const { reduceMotion } = useAccessibility();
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
  return (
    <View style={styles.stage}>
      <Animated.View style={cardStyle}>
        <GlassSurface tintColor={palette.surface} fallbackColor={palette.surface} style={styles.card}>
          <Text dynamicTypeRamp="title1" style={styles.title}>用声音，{'\n'}遇见美好</Text>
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
        </GlassSurface>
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

const useStyles = createStyles((palette, { homeHeroWave }, dark) => ({
  stage: { marginBottom: 30 },
  card: { padding: 22, borderRadius: 28 },
  title: { ...Typography.title1, color: palette.foreground },
  description: { ...Typography.subhead, color: palette.mutedForeground, marginTop: 9 },
  wave: { flexDirection: 'row', height: 76, alignItems: 'center', justifyContent: 'space-between', marginTop: 12, gap: 4 },
  waveBar: { width: 4, borderRadius: 3 },
  waveBarCore: { backgroundColor: homeHeroWave },
  waveBarMid: { backgroundColor: `${homeHeroWave}${dark ? 'B3' : 'A6'}` },
  waveBarEdge: { backgroundColor: `${homeHeroWave}${dark ? '73' : '99'}` },
  recordAction: { width: '100%', marginTop: 8 },
}));
