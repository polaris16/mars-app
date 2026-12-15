import {
  useAnimatedReaction,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { useWindowDimensions } from 'react-native';
import { useBlankContext } from './blank-context';
import { useMessageHeight } from './useMessageHeight';

export const useUserMessageAnimation = ({
  disabled,
}: {
  disabled?: boolean;
}) => {
  const { ref, onLayout, targetHeight } = useMessageHeight();
  const translateY = useSharedValue(0);
  const progress = useSharedValue(-1);
  const windowHeight = useWindowDimensions().height;
  const { userMessageHeight } = useBlankContext();
  useAnimatedReaction(
    () => {
      return targetHeight.value;
    },
    (messageHeight) => {
      userMessageHeight.set(messageHeight);
    }
  );
  useAnimatedReaction(
    () => {
      const didAnimate = progress.get() !== -1;

      if (disabled || didAnimate) return -1;

      return targetHeight.value;
    },

    (messageHeight) => {
      if (messageHeight <= 0) return;

      userMessageHeight.set(messageHeight);

      const startY = Math.max(20, windowHeight - messageHeight);

      translateY.set(
        withTiming(startY, { duration: 0 }, () => {
          translateY.set(
            withSpring(0, {
              damping: 22,
              stiffness: 160,
              mass: 1,
              overshootClamping: true,
            })
          );
        })
      );

      progress.set(withTiming(1, { duration: 380 }));
    }
  );

  const animatedStyle = useAnimatedStyle(() => {
    return {
      transform: [{ translateY: translateY.value }],
      opacity: disabled ? 1 : progress.value,
    };
  }, [disabled, progress, translateY]);

  const didUserMessageAnimate = useDerivedValue(() =>
    disabled ? 1 : progress.get() === 1
  );

  return {
    ref: ref,
    onLayout,
    didUserMessageAnimate,
    style: animatedStyle,
  };
};
