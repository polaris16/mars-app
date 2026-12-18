import { GlassView } from '@/components/ui/gluestack/liquid-glass';
import { createStyles, useTheme } from '@/hooks/use-theme';
import { DIMMED_OPACITY, DISABLED_OPACITY } from '@/constants/interaction';
import { Ionicons } from '@expo/vector-icons';
import { Pressable, View, type PressableProps, type ViewProps } from 'react-native';
import type { ComponentProps, PropsWithChildren } from 'react';

type GlassSurfaceProps = Omit<ComponentProps<typeof GlassView>, 'className'> & { tone?: 'light' | 'dark' | 'muted' };

/**
 * Shared glass material, using the existing monochrome palette.
 * `dark` is the prominent tone: glass in the `primary` color, which is the opposite of the current appearance.
 */
export function GlassSurface({ tone = 'light', style, ...props }: GlassSurfaceProps) {
  const styles = useStyles();
  const { scheme, palette } = useTheme();
  const prominent = tone === 'dark';
  const darkGlass = prominent ? scheme === 'light' : scheme === 'dark';
  // Two-digit suffixes are opacity: CC 80%, 40 25%, 30 19%, F0 94%, B8 72%.
  return <GlassView
    glassEffectStyle="regular"
    colorScheme={darkGlass ? 'dark' : 'light'}
    tintColor={prominent ? `${palette.primary}CC` : tone === 'muted' ? `${palette.muted}40` : `${palette.surface}30`}
    fallbackColor={prominent ? `${palette.primary}F0` : tone === 'muted' ? `${palette.muted}B8` : `${palette.surface}B8`}
    {...props}
    style={[styles.surface, darkGlass && styles.dark, style]}
  />;
}

type GlassPressableProps = PressableProps & {
  tone?: GlassSurfaceProps['tone'];
  surfaceStyle?: GlassSurfaceProps['style'];
};

export function GlassPressable({ children, disabled, tone, surfaceStyle, style, ...props }: GlassPressableProps) {
  const styles = useStyles();
  return <Pressable accessibilityRole="button" disabled={disabled} {...props} style={state => [
    typeof style === 'function' ? style(state) : style,
    state.pressed && styles.pressed,
  ]}>
    {state => <GlassSurface isInteractive={!disabled} tone={tone} style={surfaceStyle}>
      {typeof children === 'function' ? children(state) : children}
    </GlassSurface>}
  </Pressable>;
}

export function GlassCloseButton({ onPress, disabled, accessibilityLabel = '关闭' }: {
  onPress: () => void;
  disabled?: boolean;
  accessibilityLabel?: string;
}) {
  const styles = useStyles();
  const { palette } = useTheme();
  return (
    <GlassPressable
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      disabled={disabled}
      style={disabled && styles.disabled}
      surfaceStyle={styles.closeButton}
    >
      <Ionicons name="close" size={22} color={palette.foreground} accessible={false} />
    </GlassPressable>
  );
}

export function GlassToolbar({ children, accessibilityLabel, style }: PropsWithChildren<{
  accessibilityLabel: string;
  style?: ViewProps['style'];
}>) {
  const styles = useStyles();
  return (
    <GlassSurface role="toolbar" accessibilityLabel={accessibilityLabel} style={[styles.toolbar, style]}>
      {children}
    </GlassSurface>
  );
}

export function GlassScreen({ children, style, ...props }: ViewProps) {
  const styles = useStyles();
  return <View {...props} style={[styles.screen, style]}>{children}</View>;
}

const useStyles = createStyles(palette => ({
  surface: {
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.95)',
    borderBottomColor: 'rgba(229,229,229,0.65)',
    shadowColor: palette.shadow,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.045,
    shadowRadius: 18,
  },
  dark: { borderColor: 'rgba(255,255,255,0.18)', borderTopColor: 'rgba(255,255,255,0.3)' },
  pressed: { opacity: DIMMED_OPACITY },
  disabled: { opacity: DISABLED_OPACITY },
  closeButton: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  toolbar: {
    flexDirection: 'row',
    flexShrink: 0,
    alignItems: 'center',
    paddingHorizontal: 3,
    paddingVertical: 1,
    borderRadius: 24,
  },
  screen: { flex: 1, backgroundColor: palette.screen },
}));
