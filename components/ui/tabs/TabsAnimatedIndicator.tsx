import React, { useEffect, useState } from 'react';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withDelay,
  Easing,
  SharedValue,
} from 'react-native-reanimated';
import type { LayoutData } from '@gluestack-ui/core/tabs/creator';
import { tabsAnimationConfig } from './animation-config';
import { Platform } from 'react-native';

interface TabsAnimatedIndicatorProps {
  selectedKey: React.Key | null;
  orientation: 'horizontal' | 'vertical';
  triggerLayouts: Map<React.Key, LayoutData>;
  scrollOffset?: number;
  animatedScrollOffset?: SharedValue<number>;
  className?: string;
  style?: React.ComponentProps<typeof Animated.View>['style'];
}
const isWeb = Platform.OS === 'web';

export const TabsAnimatedIndicator = React.forwardRef<
  React.ComponentRef<typeof Animated.View>,
  TabsAnimatedIndicatorProps
>(
  (
    {
      selectedKey,
      orientation,
      triggerLayouts,
      scrollOffset = 0,
      animatedScrollOffset,
      className,
      style,
    },
    ref
  ) => {
    const animatedX = useSharedValue(0);
    const animatedY = useSharedValue(0);
    const animatedWidth = useSharedValue(0);
    const animatedHeight = useSharedValue(0);
    const [hasLayout, setHasLayout] = useState(false);
    // Create a shared value for scroll offset to use in worklet
    const scrollOffsetShared = useSharedValue(scrollOffset);

    // Update scroll offset shared value when scrollOffset changes
    useEffect(() => {
      if (!animatedScrollOffset) {
        scrollOffsetShared.set(scrollOffset);
      }
    }, [scrollOffset, scrollOffsetShared, animatedScrollOffset]);

    useEffect(() => {
      if (selectedKey && triggerLayouts.has(selectedKey)) {
        const layout = triggerLayouts.get(selectedKey);

        if (layout && layout.width > 0) {
          // Determine if this is the first time we're setting values
          const isFirstRender = !hasLayout;
          const duration = isFirstRender
            ? 0
            : tabsAnimationConfig.indicatorDuration;

          // Store the absolute x position (not adjusted for scroll)
          const timing = { duration, easing: Easing.ease };
          animatedX.set(withDelay(20, withTiming(layout.x, timing)));
          animatedY.set(withTiming(layout.y, timing));
          animatedWidth.set(withTiming(layout.width, timing));
          animatedHeight.set(withTiming(layout.height, timing));

          if (!hasLayout) {
            setHasLayout(true);
          }
        }
      }
    }, [
      selectedKey,
      triggerLayouts,
      hasLayout,
      animatedX,
      animatedY,
      animatedWidth,
      animatedHeight,
    ]);

    const animatedStyle = useAnimatedStyle(() => {
      'worklet';

      const scrollOffsetValue = (animatedScrollOffset ?? scrollOffsetShared).get();

      const xPos = orientation === 'horizontal'
        ? animatedX.get() - scrollOffsetValue
        : animatedX.get();

      // Web: react-native-reanimated does not reliably flush the transform
      // array to a CSS transform string, so use left/top instead.
      // Native: keep transform for GPU-accelerated UI-thread animation.
      if (isWeb) {
        return {
          left: xPos,
          top: animatedY.get(),
          width: animatedWidth.get(),
          height: animatedHeight.get(),
        };
      }

      return {
        transform: [
          { translateX: xPos },
          { translateY: animatedY.get() },
        ],
        width: animatedWidth.get(),
        height: animatedHeight.get(),
      };
    }, [
      orientation, animatedX, animatedY, animatedWidth, animatedHeight,
      animatedScrollOffset, scrollOffsetShared,
    ]);

    // Don't render indicator until we have valid layout data
    if (!hasLayout) {
      return null;
    }

    return (
      <Animated.View
        ref={ref}
        className={className}
        style={[
          animatedStyle,
          style,
          {
            position: 'absolute',
            zIndex: 1,
          },
        ]}
      />
    );
  }
);

TabsAnimatedIndicator.displayName = 'TabsAnimatedIndicator';
