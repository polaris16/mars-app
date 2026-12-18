import { Pressable, View, type PressableProps, type ViewProps } from 'react-native';
import { useGlassAccessibility } from '@/components/ui/gluestack/liquid-glass';
import { createStyles } from '@/hooks/use-theme';
import { DIMMED_OPACITY } from '@/constants/interaction';

type Tone = 'light' | 'dark' | 'muted';
type SurfaceProps = ViewProps & { tone?: Tone };

/** Opaque surfaces keep cards and forms in the content layer. */
export function ContentSurface({ tone = 'light', style, ...props }: SurfaceProps) {
  const styles = useStyles();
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
  const styles = useStyles();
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

const useStyles = createStyles(palette => ({
  surface: { borderRadius: 24 },
  light: { backgroundColor: palette.surface },
  dark: { backgroundColor: palette.primary },
  muted: { backgroundColor: palette.muted },
  highContrastLight: { borderWidth: 1, borderColor: palette.primary },
  highContrastDark: { borderWidth: 1, borderColor: palette.surface },
  target: { minHeight: 44 },
  pressed: { opacity: DIMMED_OPACITY },
}));
