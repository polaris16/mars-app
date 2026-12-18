import { Platform } from 'react-native';
import { Keyframe, ZoomIn } from 'react-native-reanimated';

export function overlayEntering(duration: number) {
  // Native ZoomIn only animates scale. The web preset also faded in from opacity 0.
  if (Platform.OS === 'web') {
    return new Keyframe({
      0: { transform: [{ scale: 0.9 }], opacity: 0 },
      100: { transform: [{ scale: 1 }], opacity: 1 },
    }).duration(duration);
  }

  return ZoomIn.duration(duration).withInitialValues({ scale: 0.9 });
}
