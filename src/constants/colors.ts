/**
 * Color roles from the DESIGN.md table, in four variants: light and dark, each with an
 * increased-contrast version. Add a role there before adding one here, and give it a
 * value in every variant.
 *
 * Components read the active variant with `usePalette()` / `createStyles()` from
 * `@/hooks/use-theme`; nothing here follows the system appearance by itself.
 */

/** Opacity suffixes for the two translucent accent roles. */
const ALPHA_32 = '52';
const ALPHA_9 = '18';
const ALPHA_45 = '73';
const ALPHA_16 = '29';

const lightPalette = {
  foreground: '#0A0A0A',
  subtleForeground: '#404040',
  mutedForeground: '#616161',
  placeholder: '#6B6B6B',
  disabledForeground: '#8E8E93',
  primary: '#171717',
  primaryForeground: '#FAFAFA',
  surface: '#FFFFFF',
  screen: '#F2F2F7',
  muted: '#F5F5F5',
  fill: '#E9E9EE',
  border: '#E5E5E5',
  controlBorder: '#8E8E93',
  destructive: '#B42318',
  destructiveSurface: '#FEF3F2',
  destructiveBorder: '#FECDCA',
  warning: '#9A5B00',
  warningSurface: '#FFF4DF',
  success: '#18794E',
  successSurface: '#E6F7EE',
  selection: '#005CB8',
  selectionSurface: '#E6F1FF',
  warm: '#6B4700',
  warmSurface: '#FFE9A8',
  /** Below 4.5:1 on white: icons, tints and decoration only; text uses `selection`. */
  accent: '#0088FF',
  accentMuted: `#0088FF${ALPHA_32}`,
  accentSubtle: `#0088FF${ALPHA_9}`,
  /** Text and icons on photos, video and dark scrims; the same in every appearance. */
  mediaForeground: '#FAFAFA',
  /** Pressed state of icon buttons that sit on glass. */
  pressedOverlay: '#1717171A',
  shadow: '#171717',
};

export type PaletteColors = { [Role in keyof typeof lightPalette]: string };

const darkPalette: PaletteColors = {
  foreground: '#FAFAFA',
  subtleForeground: '#D4D4D4',
  mutedForeground: '#A8A8A8',
  placeholder: '#A8A8A8',
  disabledForeground: '#6E6E73',
  primary: '#FAFAFA',
  primaryForeground: '#171717',
  surface: '#1C1C1E',
  screen: '#000000',
  muted: '#2C2C2E',
  fill: '#3A3A3C',
  border: '#38383A',
  controlBorder: '#8E8E93',
  destructive: '#FF6B63',
  destructiveSurface: '#3A1614',
  destructiveBorder: '#7A271A',
  warning: '#FFB84D',
  warningSurface: '#3B2808',
  success: '#3DD68C',
  successSurface: '#0E3323',
  selection: '#66B2FF',
  selectionSurface: '#0E2A47',
  warm: '#FFD978',
  warmSurface: '#3D2F0A',
  accent: '#1A94FF',
  accentMuted: `#1A94FF${ALPHA_45}`,
  accentSubtle: `#1A94FF${ALPHA_16}`,
  mediaForeground: '#FAFAFA',
  pressedOverlay: '#FFFFFF29',
  shadow: '#000000',
};

/** Increase Contrast: stronger text, borders and tints on the same surfaces. */
const lightHighContrastPalette: PaletteColors = {
  ...lightPalette,
  foreground: '#000000',
  subtleForeground: '#2B2B2B',
  mutedForeground: '#474747',
  placeholder: '#4D4D4D',
  disabledForeground: '#6E6E73',
  primary: '#000000',
  primaryForeground: '#FFFFFF',
  border: '#A3A3A8',
  controlBorder: '#5C5C61',
  destructive: '#8F1C13',
  destructiveBorder: '#F2998F',
  warning: '#6E4000',
  success: '#0F5C3A',
  selection: '#00478F',
  warm: '#4D3300',
  accent: '#0066CC',
  accentMuted: `#0066CC${ALPHA_45}`,
  accentSubtle: `#0066CC${ALPHA_9}`,
  mediaForeground: '#FFFFFF',
};

const darkHighContrastPalette: PaletteColors = {
  ...darkPalette,
  foreground: '#FFFFFF',
  subtleForeground: '#E5E5E5',
  mutedForeground: '#C7C7C7',
  placeholder: '#C2C2C2',
  disabledForeground: '#98989D',
  primary: '#FFFFFF',
  primaryForeground: '#000000',
  border: '#6C6C70',
  controlBorder: '#AEAEB2',
  destructive: '#FF9B94',
  destructiveBorder: '#B3382A',
  warning: '#FFD280',
  success: '#6EE7A8',
  selection: '#99CCFF',
  warm: '#FFE7AD',
  accent: '#4DA6FF',
  accentMuted: `#4DA6FF${ALPHA_45}`,
  accentSubtle: `#4DA6FF${ALPHA_16}`,
  mediaForeground: '#FFFFFF',
};

/** Colors owned by a single illustration or status indicator; not for general UI. */
const lightFeatureColors = {
  homeHeroWave: '#0066FF',
  familyWave: '#E5A50A',
  ratingStar: '#FFC107',
  aiSparkle: '#8A5300',
  availability: { today: '#6EE7B7', tomorrow: '#FCD34D', thisWeek: '#7DD3FC' },
  tryOnArtwork: {
    surface: '#F5F1FB',
    glow: '#E9DFF8',
    tileBack: '#E3D9F2',
    sparkle: '#9275C8',
    icon: '#5B4A80',
    label: '#65538A',
    shadow: '#53416E',
  },
};

export type FeatureColorSet = typeof lightFeatureColors;

const darkFeatureColors: FeatureColorSet = {
  homeHeroWave: darkPalette.accent,
  familyWave: darkPalette.warm,
  ratingStar: '#FFC107',
  aiSparkle: '#FFC266',
  availability: { today: '#6EE7B7', tomorrow: '#FCD34D', thisWeek: '#7DD3FC' },
  tryOnArtwork: {
    surface: '#241D33',
    glow: '#33284A',
    tileBack: '#3B2F56',
    sparkle: '#B79CEB',
    icon: '#D9CCF5',
    label: '#CFC2EB',
    shadow: '#000000',
  },
};

export type ColorScheme = 'light' | 'dark';

export type Theme = {
  scheme: ColorScheme;
  highContrast: boolean;
  palette: PaletteColors;
  featureColors: FeatureColorSet;
};

const lightTheme: Theme = { scheme: 'light', highContrast: false, palette: lightPalette, featureColors: lightFeatureColors };
const darkTheme: Theme = { scheme: 'dark', highContrast: false, palette: darkPalette, featureColors: darkFeatureColors };
const lightHighContrastTheme: Theme = {
  scheme: 'light', highContrast: true, palette: lightHighContrastPalette,
  featureColors: {
    ...lightFeatureColors,
    homeHeroWave: lightHighContrastPalette.accent,
    familyWave: lightHighContrastPalette.warm,
  },
};
const darkHighContrastTheme: Theme = {
  scheme: 'dark', highContrast: true, palette: darkHighContrastPalette,
  featureColors: {
    ...darkFeatureColors,
    homeHeroWave: darkHighContrastPalette.accent,
    familyWave: darkHighContrastPalette.warm,
  },
};

export const DEFAULT_THEME = lightTheme;

/** Always returns one of four fixed objects, so a theme can be used as a cache key. */
export function themeFor(scheme: ColorScheme, highContrast: boolean): Theme {
  if (scheme === 'dark') return highContrast ? darkHighContrastTheme : darkTheme;
  return highContrast ? lightHighContrastTheme : lightTheme;
}
