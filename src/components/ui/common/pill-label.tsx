import { Text, View } from 'react-native';

import { Typography } from '@/constants/typography';
import { useAccessibility } from '@/hooks/use-accessibility';
import { createStyles } from '@/hooks/use-theme';

export type PillLabelProps = {
  tone: 'warm' | 'selection' | 'success' | 'warning' | 'muted';
  tabularNums?: boolean;
  /** Keep the label's measured size without showing it or exposing it to screen readers. */
  invisible?: boolean;
  children: string;
};

export function PillLabel({ tone, tabularNums, invisible, children }: PillLabelProps) {
  const styles = useStyles();
  const { highContrast, reduceTransparency } = useAccessibility();
  const showSheen = !invisible && !highContrast && !reduceTransparency;

  return (
    <View
      aria-hidden={invisible}
      style={[styles.pill, invisible ? styles.invisible : styles[`${tone}Surface`], showSheen && styles.sheen]}
    >
      <Text dynamicTypeRamp="caption1" style={[styles.text, styles[tone], tabularNums && styles.tabularNums]}>
        {children}
      </Text>
    </View>
  );
}

const useStyles = createStyles((palette, _featureColors, dark) => ({
  pill: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 9999, flexShrink: 1, overflow: 'hidden' },
  invisible: { opacity: 0, pointerEvents: 'none' },
  text: Typography.caption1Emphasized,
  tabularNums: { fontVariant: ['tabular-nums'] },
  warmSurface: { backgroundColor: palette.warmSurface },
  warm: { color: palette.warm },
  selectionSurface: { backgroundColor: palette.selectionSurface },
  selection: { color: palette.selection },
  successSurface: { backgroundColor: palette.successSurface },
  success: { color: palette.success },
  warningSurface: { backgroundColor: palette.warningSurface },
  warning: { color: palette.warning },
  mutedSurface: { backgroundColor: palette.muted },
  muted: { color: palette.subtleForeground },
  sheen: {
    // Keep the reflections within the padding so the text stays on a solid background.
    backgroundImage: [
      `radial-gradient(ellipse 62% 3px at 32% 0%, rgba(255, 255, 255, ${dark ? 0.44 : 0.62}), rgba(255, 255, 255, 0))`,
      `radial-gradient(ellipse 46% 2px at 76% 100%, rgba(255, 255, 255, ${dark ? 0.24 : 0.34}), rgba(255, 255, 255, 0))`,
    ].join(', '),
    boxShadow: 'inset 0 0 0 1px rgba(255, 255, 255, 0.18)',
  },
}));
