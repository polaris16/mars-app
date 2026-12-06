export const SCREEN_BACKGROUND = '#F2F2F7';

const ACCENT = '#0088FF';

/** Color roles from the DESIGN.md table; add a role there before adding one here. */
export const Palette = {
  foreground: '#0A0A0A',
  subtleForeground: '#404040',
  mutedForeground: '#616161',
  placeholder: '#6B6B6B',
  disabledForeground: '#8E8E93',
  primary: '#171717',
  primaryForeground: '#FAFAFA',
  surface: '#FFFFFF',
  screen: SCREEN_BACKGROUND,
  muted: '#F5F5F5',
  fill: '#E9E9EE',
  border: '#E5E5E5',
  controlBorder: '#8E8E93',
  destructive: '#B42318',
  destructiveSurface: '#FEF3F2',
  destructiveBorder: '#FECDCA',
  success: '#18794E',
  selection: '#005CB8',
  selectionSurface: '#E6F1FF',
  warm: '#A4410F',
  warmSurface: '#FFF0E5',
  /** Below 4.5:1 on white: icons, tints and decoration only; text uses `selection`. */
  accent: ACCENT,
  accentMuted: `${ACCENT}52`,
  accentSubtle: `${ACCENT}18`,
  shadow: '#171717',
} as const;

/** Colors owned by a single illustration or status indicator; not for general UI. */
export const FeatureColors = {
  ratingStar: '#FFC107',
  aiSparkle: '#8A5300',
  availability: { today: '#6EE7B7', tomorrow: '#FCD34D', thisWeek: '#7DD3FC' },
  brandLogoGradient: ['#FFF5DF', '#F7EAE5', '#EBF2E9'],
  tryOnArtwork: {
    surface: '#F5F1FB',
    glow: '#E9DFF8',
    tileBack: '#E3D9F2',
    sparkle: '#9275C8',
    icon: '#5B4A80',
    label: '#65538A',
    shadow: '#53416E',
  },
} as const;
