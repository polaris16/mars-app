import { Ionicons } from '@expo/vector-icons';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, Text, type StyleProp, type ViewStyle } from 'react-native';

import { Palette } from '@/constants/colors';
import { DIMMED_OPACITY } from '@/constants/interaction';
import { Typography } from '@/constants/typography';

type IconName = ComponentProps<typeof Ionicons>['name'];

type DarkButtonProps = {
  label: string;
  accessibilityLabel?: string;
  disabled?: boolean;
  onPress?: () => void;
  /** `large` is the main action of a form, dialog or onboarding step. */
  size?: 'regular' | 'large';
  leadingIcon?: IconName;
  trailingIcon?: IconName;
  style?: StyleProp<ViewStyle>;
};

export function DarkButton({ label, accessibilityLabel, disabled, onPress, size = 'regular', leadingIcon, trailingIcon, style }: DarkButtonProps) {
  const large = size === 'large';
  const iconSize = large ? 18 : 16;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.button, large && styles.large, style, (pressed || disabled) && styles.dimmed]}
    >
      {leadingIcon && <Ionicons name={leadingIcon} size={iconSize} color={Palette.primaryForeground} accessible={false} />}
      <Text dynamicTypeRamp={large ? 'headline' : 'subheadline'} style={large ? styles.largeLabel : styles.label}>{label}</Text>
      {trailingIcon && <Ionicons name={trailingIcon} size={iconSize} color={Palette.primaryForeground} accessible={false} />}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { minHeight: 44, flexDirection: 'row', gap: 8, paddingHorizontal: 13, paddingVertical: 8, borderRadius: 22, backgroundColor: Palette.primary, alignItems: 'center', justifyContent: 'center' },
  large: { minHeight: 52, paddingHorizontal: 24, paddingVertical: 12, borderRadius: 9999 },
  dimmed: { opacity: DIMMED_OPACITY },
  label: { ...Typography.subheadEmphasized, flexShrink: 1, color: Palette.primaryForeground, textAlign: 'center' },
  largeLabel: { ...Typography.headline, flexShrink: 1, color: Palette.primaryForeground, textAlign: 'center' },
});
