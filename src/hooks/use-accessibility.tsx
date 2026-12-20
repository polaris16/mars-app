import React, { createContext, useContext, useEffect, useState } from 'react';
import { AccessibilityInfo, Platform } from 'react-native';

export type SystemAccessibility = {
  reduceTransparency: boolean;
  reduceMotion: boolean;
  highContrast: boolean;
};

const AccessibilityContext = createContext<SystemAccessibility>({
  reduceTransparency: false,
  reduceMotion: false,
  highContrast: false,
});

export function useAccessibility() {
  return useContext(AccessibilityContext);
}

export function AccessibilityProvider({ children }: React.PropsWithChildren) {
  const [reduceTransparency, setReduceTransparency] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(true);
  const [highContrast, setHighContrast] = useState(false);

  useEffect(() => {
    let active = true;
    const motion = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);
    void AccessibilityInfo.isReduceMotionEnabled()
      .then(value => {
        if (active) setReduceMotion(value);
      })
      .catch(() => {});

    const transparency = Platform.OS === 'ios'
      ? AccessibilityInfo.addEventListener('reduceTransparencyChanged', setReduceTransparency)
      : null;
    const contrast = Platform.OS === 'ios'
      ? AccessibilityInfo.addEventListener('darkerSystemColorsChanged', setHighContrast)
      : Platform.OS === 'android'
        ? AccessibilityInfo.addEventListener('highTextContrastChanged', setHighContrast)
        : null;

    if (Platform.OS === 'ios') {
      void AccessibilityInfo.isReduceTransparencyEnabled()
        .then(value => {
          if (active) setReduceTransparency(value);
        })
        .catch(() => {});
      void AccessibilityInfo.isDarkerSystemColorsEnabled()
        .then(value => {
          if (active) setHighContrast(value);
        })
        .catch(() => {});
    } else if (Platform.OS === 'android') {
      void AccessibilityInfo.isHighTextContrastEnabled()
        .then(value => {
          if (active) setHighContrast(value);
        })
        .catch(() => {});
    }

    return () => {
      active = false;
      motion.remove();
      transparency?.remove();
      contrast?.remove();
    };
  }, []);

  return (
    <AccessibilityContext value={{ reduceTransparency, reduceMotion, highContrast }}>
      {children}
    </AccessibilityContext>
  );
}
