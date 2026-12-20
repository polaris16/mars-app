import {
  GlassContainer as ExpoGlassContainer,
  GlassView as ExpoGlassView,
  isGlassEffectAPIAvailable,
  isLiquidGlassAvailable,
  type GlassContainerProps,
  type GlassViewProps,
} from 'expo-glass-effect';
import { styled } from 'nativewind';
import React from 'react';
import { Platform, View, type ViewStyle } from 'react-native';

import { useAccessibility } from '@/hooks/use-accessibility';
import { useTheme } from '@/hooks/use-theme';

// gluestack-ui v5 LiquidGlass, with capability checks, accessibility opaque fallback, and web blur fallback.
const nativeGlassAvailable = Platform.OS === 'ios'
  && isGlassEffectAPIAvailable()
  && isLiquidGlassAvailable();

const StyledGlassView = styled(ExpoGlassView, { className: 'style' });
const StyledGlassContainer = styled(ExpoGlassContainer, { className: 'style' });

type Props = GlassViewProps & { className?: string; fallbackColor?: string };

export const GlassView = React.forwardRef<React.ComponentRef<typeof ExpoGlassView>, Props>(
  function GlassView(
    {
      className,
      style,
      fallbackColor,
      glassEffectStyle = 'regular',
      tintColor,
      isInteractive,
      colorScheme = 'auto',
      ...props
    },
    ref,
  ) {
    const { reduceTransparency, highContrast } = useAccessibility();
    const { scheme, palette } = useTheme();
    const opaque = reduceTransparency || highContrast;

    if (nativeGlassAvailable && !opaque) {
      return (
        <StyledGlassView
          ref={ref}
          {...props}
          className={className}
          style={style}
          glassEffectStyle={glassEffectStyle}
          tintColor={tintColor}
          isInteractive={isInteractive}
          colorScheme={colorScheme}
        />
      );
    }

    const dark = colorScheme === 'auto' ? scheme === 'dark' : colorScheme === 'dark';
    const inverted = dark !== (scheme === 'dark');
    const opaqueBackground = inverted ? palette.primary : palette.surface;
    const highContrastBorder = inverted ? palette.surface : palette.primary;
    const defaultTranslucent = dark ? 'rgba(28,28,30,0.92)' : 'rgba(255,255,255,0.72)';
    const webBlur = Platform.OS === 'web'
      ? ({
          backdropFilter: 'blur(24px) saturate(140%)',
          WebkitBackdropFilter: 'blur(24px) saturate(140%)',
        } as ViewStyle)
      : undefined;

    return (
      <View
        ref={ref}
        {...props}
        className={className}
        style={[
          { backgroundColor: opaque ? opaqueBackground : fallbackColor ?? defaultTranslucent },
          !opaque && webBlur,
          style,
          highContrast && { borderWidth: 1, borderColor: highContrastBorder },
        ]}
      />
    );
  },
);

export const GlassContainer = React.forwardRef<
  React.ComponentRef<typeof ExpoGlassContainer>,
  GlassContainerProps & { className?: string }
>(function GlassContainer({ className, spacing, ...props }, ref) {
  const { reduceTransparency, highContrast } = useAccessibility();
  return nativeGlassAvailable && !reduceTransparency && !highContrast
    ? <StyledGlassContainer ref={ref} {...props} className={className} spacing={spacing} />
    : <View ref={ref} {...props} className={className} />;
});

GlassView.displayName = 'GlassView';
GlassContainer.displayName = 'GlassContainer';

export { isGlassEffectAPIAvailable, isLiquidGlassAvailable };
export type { GlassColorScheme, GlassContainerProps, GlassStyle, GlassViewProps } from 'expo-glass-effect';
