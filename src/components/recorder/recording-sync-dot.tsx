import { useEffect } from 'react';
import Animated, {
  cancelAnimation,
  Easing,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { createStyles } from '@/hooks/use-theme';

/** 点「停止」后等待同步结果时闪烁的圆点，参照 ChatGPT 输出时的圆点：一明一暗，同时略微缩放。 */
export function RecordingSyncDot() {
  const styles = useStyles();
  const fade = useSharedValue(0);

  useEffect(() => {
    // Reanimated 默认会随系统的「减少动态效果」停掉动画，这个圆点要始终闪烁。
    const reduceMotion = ReduceMotion.Never;
    const dim = withTiming(1, { duration: 625, easing: Easing.inOut(Easing.ease), reduceMotion });
    fade.set(withRepeat(dim, -1, true, undefined, reduceMotion));
    return () => cancelAnimation(fade);
  }, [fade]);

  const pulse = useAnimatedStyle(() => ({
    opacity: 1 - 0.65 * fade.get(),
    transform: [{ scale: 1 - 0.2 * fade.get() }],
  }));
  return (
    <Animated.View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel="正在同步录音"
      style={[styles.dot, pulse]}
    />
  );
}

const useStyles = createStyles(palette => ({
  dot: { width: 15, height: 15, borderRadius: 7.5, backgroundColor: palette.foreground },
}));
