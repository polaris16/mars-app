import { Ionicons } from '@expo/vector-icons';
import type { ComponentProps } from 'react';
import { ActivityIndicator, Pressable, Text, type StyleProp, type ViewStyle } from 'react-native';

import { createStyles, usePalette } from '@/hooks/use-theme';
import { DIMMED_OPACITY, DISABLED_OPACITY } from '@/constants/interaction';
import { Typography } from '@/constants/typography';

type IconName = ComponentProps<typeof Ionicons>['name'];

type DarkButtonProps = {
  label: string;
  accessibilityLabel?: string;
  disabled?: boolean;
  /** An action is in progress: shows an activity indicator and ignores presses. Stays more readable than a disabled button. */
  loading?: boolean;
  onPress?: () => void;
  /** `large` is the main action of a form, dialog or onboarding step. */
  size?: 'regular' | 'large';
  leadingIcon?: IconName;
  trailingIcon?: IconName;
  style?: StyleProp<ViewStyle>;
};

export function DarkButton({ label, accessibilityLabel, disabled, loading, onPress, size = 'regular', leadingIcon, trailingIcon, style }: DarkButtonProps) {
  const styles = useStyles();
  const palette = usePalette();
  const large = size === 'large';
  const iconSize = large ? 18 : 16;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ busy: loading }}
      disabled={disabled || loading}
      onPress={onPress}
      style={({ pressed }) => [styles.button, large && styles.large, style, loading || pressed ? styles.dimmed : disabled && styles.disabled]}
    >
      {loading
        ? <ActivityIndicator size="small" color={palette.primaryForeground} accessible={false} />
        : leadingIcon && <Ionicons name={leadingIcon} size={iconSize} color={palette.primaryForeground} accessible={false} />}
      <Text dynamicTypeRamp={large ? 'headline' : 'subheadline'} style={large ? styles.largeLabel : styles.label}>{label}</Text>
      {trailingIcon && <Ionicons name={trailingIcon} size={iconSize} color={palette.primaryForeground} accessible={false} />}
    </Pressable>
  );
}

const useStyles = createStyles(palette => ({
  button: { minHeight: 44, flexDirection: 'row', gap: 8, paddingHorizontal: 13, paddingVertical: 8, borderRadius: 22, backgroundColor: palette.primary, alignItems: 'center', justifyContent: 'center' },
  large: { minHeight: 52, paddingHorizontal: 24, paddingVertical: 12, borderRadius: 9999 },
  dimmed: { opacity: DIMMED_OPACITY },
  disabled: { opacity: DISABLED_OPACITY },
  label: { ...Typography.subheadEmphasized, flexShrink: 1, color: palette.primaryForeground, textAlign: 'center' },
  largeLabel: { ...Typography.headline, flexShrink: 1, color: palette.primaryForeground, textAlign: 'center' },
}));
