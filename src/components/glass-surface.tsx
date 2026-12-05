import { GlassView } from '@/components/ui/liquid-glass';
import { Palette, SCREEN_BACKGROUND } from '@/constants/colors';
import { DIMMED_OPACITY } from '@/constants/interaction';
import { Pressable, StyleSheet, View, type PressableProps, type ViewProps } from 'react-native';
import type { ComponentProps, PropsWithChildren } from 'react';

type GlassSurfaceProps = Omit<ComponentProps<typeof GlassView>, 'className'> & { tone?: 'light' | 'dark' | 'muted' };

/** Shared glass material, using the existing monochrome palette. */
export function GlassSurface({ tone = 'light', style, ...props }: GlassSurfaceProps) {
  const dark = tone === 'dark';
  return <GlassView
    glassEffectStyle="regular"
    colorScheme={dark ? 'dark' : 'light'}
    tintColor={dark ? `${Palette.primary}CC` : tone === 'muted' ? `${Palette.muted}40` : `${Palette.surface}30`}
    fallbackColor={dark ? 'rgba(23,23,23,0.94)' : tone === 'muted' ? 'rgba(245,245,245,0.72)' : 'rgba(255,255,255,0.72)'}
    {...props}
    style={[styles.surface, dark && styles.dark, style]}
  />;
}

type GlassPressableProps = PressableProps & {
  tone?: GlassSurfaceProps['tone'];
  surfaceStyle?: GlassSurfaceProps['style'];
};

export function GlassPressable({ children, disabled, tone, surfaceStyle, style, ...props }: GlassPressableProps) {
  return <Pressable accessibilityRole="button" disabled={disabled} {...props} style={state => [
    typeof style === 'function' ? style(state) : style,
    state.pressed && styles.pressed,
  ]}>
    {state => <GlassSurface isInteractive={!disabled} tone={tone} style={surfaceStyle}>
      {typeof children === 'function' ? children(state) : children}
    </GlassSurface>}
  </Pressable>;
}

export function GlassToolbar({ children, accessibilityLabel, style }: PropsWithChildren<{
  accessibilityLabel: string;
  style?: ViewProps['style'];
}>) {
  return (
    <GlassSurface role="toolbar" accessibilityLabel={accessibilityLabel} style={[styles.toolbar, style]}>
      {children}
    </GlassSurface>
  );
}

export function GlassScreen({ children, style, ...props }: ViewProps) {
  return <View {...props} style={[styles.screen, style]}>{children}</View>;
}

const styles = StyleSheet.create({
  surface: {
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.95)',
    borderBottomColor: 'rgba(229,229,229,0.65)',
    shadowColor: Palette.shadow,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.045,
    shadowRadius: 18,
  },
  dark: { borderColor: 'rgba(255,255,255,0.18)', borderTopColor: 'rgba(255,255,255,0.3)' },
  pressed: { opacity: DIMMED_OPACITY },
  toolbar: {
    flexDirection: 'row',
    flexShrink: 0,
    alignItems: 'center',
    paddingHorizontal: 3,
    paddingVertical: 1,
    borderRadius: 24,
  },
  screen: { flex: 1, backgroundColor: SCREEN_BACKGROUND },
});
