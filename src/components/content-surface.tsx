import { Pressable, StyleSheet, View, type PressableProps, type ViewProps } from 'react-native';
import { useGlassAccessibility } from '@/components/ui/liquid-glass';
import { Palette } from '@/constants/colors';
import { DIMMED_OPACITY } from '@/constants/interaction';

type Tone = 'light' | 'dark' | 'muted';
type SurfaceProps = ViewProps & { tone?: Tone };

/** Opaque surfaces keep cards and forms in the content layer. */
export function ContentSurface({ tone = 'light', style, ...props }: SurfaceProps) {
  const { highContrast } = useGlassAccessibility();
  return <View {...props} style={[
    styles.surface,
    styles[tone],
    highContrast && (tone === 'dark' ? styles.highContrastDark : styles.highContrastLight),
    style,
  ]} />;
}

type ContentPressableProps = PressableProps & {
  tone?: Tone;
  surfaceStyle?: ViewProps['style'];
};

export function ContentPressable({ children, tone, surfaceStyle, style, ...props }: ContentPressableProps) {
  return <Pressable accessibilityRole="button" {...props} style={state => [
    styles.target,
    typeof style === 'function' ? style(state) : style,
    state.pressed && styles.pressed,
  ]}>
    {state => <ContentSurface tone={tone} style={surfaceStyle}>
      {typeof children === 'function' ? children(state) : children}
    </ContentSurface>}
  </Pressable>;
}

const styles = StyleSheet.create({
  surface: { borderRadius: 24 },
  light: { backgroundColor: Palette.surface },
  dark: { backgroundColor: Palette.primary },
  muted: { backgroundColor: Palette.muted },
  highContrastLight: { borderWidth: 1, borderColor: Palette.primary },
  highContrastDark: { borderWidth: 1, borderColor: Palette.surface },
  target: { minHeight: 44 },
  pressed: { opacity: DIMMED_OPACITY },
});
