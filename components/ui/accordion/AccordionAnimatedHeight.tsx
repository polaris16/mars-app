import React from 'react';
import { LayoutChangeEvent } from 'react-native';
import Animated, {
    useAnimatedStyle,
    useSharedValue,
    withTiming,
} from 'react-native-reanimated';

interface AnimatedHeightProps {
  isExpanded: boolean;
  children: React.ReactNode;
  duration?: number;
  style?: React.ComponentProps<typeof Animated.View>['style'];
}

export const AnimatedHeight: React.FC<AnimatedHeightProps> = ({
  isExpanded,
  children,
  duration = 300,
  style,
}) => {
  const measuredHeight = useSharedValue(0);
  const progress = useSharedValue(isExpanded ? 1 : 0);

  const onLayout = (event: LayoutChangeEvent) => {
    const height = event.nativeEvent.layout.height;
    if (height > 0 && measuredHeight.get() !== height) {
      measuredHeight.set(height);
    }
  };

  // Update progress when isExpanded changes
  React.useEffect(() => {
    progress.set(withTiming(isExpanded ? 1 : 0, { duration }));
  }, [isExpanded, duration, progress]);

  const animatedStyle = useAnimatedStyle(() => {
    const opacity = progress.get();
    return {
      height: opacity * measuredHeight.get(),
      opacity,
      overflow: 'hidden',
    };
  }, [progress, measuredHeight]);

  return (
    <Animated.View style={[animatedStyle, style]}>
      <Animated.View
        onLayout={onLayout}
        style={{ position: 'absolute', width: '100%' }}
      >
        {children}
      </Animated.View>
    </Animated.View>
  );
};
