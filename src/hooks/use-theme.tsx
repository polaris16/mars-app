import { createContext, useContext, useSyncExternalStore, type PropsWithChildren } from 'react';
import { Appearance, StyleSheet, type ImageStyle, type TextStyle, type ViewStyle } from 'react-native';

import { useGlassAccessibility } from '@/components/ui/gluestack/liquid-glass';
import { DEFAULT_THEME, themeFor, type ColorScheme, type FeatureColorSet, type PaletteColors, type Theme } from '@/constants/colors';

const ThemeContext = createContext<Theme>(DEFAULT_THEME);

function subscribeToScheme(onChange: () => void) {
  const subscription = Appearance.addChangeListener(onChange);
  return () => subscription.remove();
}

function currentScheme(): ColorScheme {
  return Appearance.getColorScheme() === 'dark' ? 'dark' : 'light';
}

/** Server-rendered web pages are light; the page switches right after it hydrates. */
function serverScheme(): ColorScheme {
  return 'light';
}

/**
 * Follows the system appearance and the Increase Contrast setting.
 * Render inside `GlassAccessibilityProvider`, which reads the contrast setting.
 */
export function AppThemeProvider({ children }: PropsWithChildren) {
  const scheme = useSyncExternalStore(subscribeToScheme, currentScheme, serverScheme);
  const { highContrast } = useGlassAccessibility();
  return <ThemeContext value={themeFor(scheme, highContrast)}>{children}</ThemeContext>;
}

/** The active appearance: `scheme`, `highContrast`, `palette` and `featureColors`. */
export function useTheme(): Theme {
  return useContext(ThemeContext);
}

/** The color roles of the active appearance. */
export function usePalette(): PaletteColors {
  return useContext(ThemeContext).palette;
}

/** Illustration and status colors of the active appearance. */
export function useFeatureColors(): FeatureColorSet {
  return useContext(ThemeContext).featureColors;
}

type NamedStyles<T> = { [Key in keyof T]: ViewStyle | TextStyle | ImageStyle };

/** `dark` is for material values (rim light, translucent chips) that are not color roles. */
type StyleFactory<T> = (palette: PaletteColors, featureColors: FeatureColorSet, dark: boolean) => T & NamedStyles<any>;

function stylesByTheme<T extends NamedStyles<T> | NamedStyles<any>>(
  factory: StyleFactory<T>,
) {
  const cache = new Map<Theme, T>();
  return (theme: Theme) => {
    let styles = cache.get(theme);
    if (!styles) {
      styles = StyleSheet.create(factory(theme.palette, theme.featureColors, theme.scheme === 'dark'));
      cache.set(theme, styles);
    }
    return styles;
  };
}

/**
 * `StyleSheet.create` for styles that use color roles. Returns a hook; call it in every
 * component that reads the styles:
 *
 *     const useStyles = createStyles(palette => ({ title: { color: palette.foreground } }));
 *     function Title() { const styles = useStyles(); … }
 *
 * Each appearance builds its style sheet once.
 */
export function createStyles<T extends NamedStyles<T> | NamedStyles<any>>(
  factory: StyleFactory<T>,
): () => T {
  const resolve = stylesByTheme<T>(factory);
  return function useStyles() {
    return resolve(useContext(ThemeContext));
  };
}
