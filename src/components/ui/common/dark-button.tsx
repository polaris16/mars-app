import type { LucideIcon } from 'lucide-react-native';
import { useWindowDimensions, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';

import { Button, ButtonSpinner, ButtonText } from '@/components/ui/gluestack/button';
import { usePalette } from '@/hooks/use-theme';

type DarkButtonProps = {
  label: string;
  accessibilityLabel?: string;
  disabled?: boolean;
  /** An action is in progress: shows an activity indicator and ignores presses. Stays more readable than a disabled button. */
  loading?: boolean;
  onPress?: () => void;
  onPressIn?: PressableProps['onPressIn'];
  onPressOut?: PressableProps['onPressOut'];
  /** `large` is the main action of a form, dialog or onboarding step. */
  size?: 'regular' | 'large';
  leadingIcon?: LucideIcon;
  trailingIcon?: LucideIcon;
  leadingIconFilled?: boolean;
  trailingIconFilled?: boolean;
  style?: StyleProp<ViewStyle>;
};

export function DarkButton({
  label,
  accessibilityLabel,
  disabled,
  loading,
  onPress,
  onPressIn,
  onPressOut,
  size = 'regular',
  leadingIcon,
  trailingIcon,
  leadingIconFilled,
  trailingIconFilled,
  style,
}: DarkButtonProps) {
  const palette = usePalette();
  const { fontScale } = useWindowDimensions();
  const large = size === 'large';
  const iconScale = Math.max(1, Math.min(fontScale, 2));
  const iconSize = Math.round((large ? 21 : 18) * iconScale);
  const LeadingIcon = leadingIcon;
  const TrailingIcon = trailingIcon;

  return (
    <Button
      action="primary"
      variant="solid"
      size={large ? 'lg' : 'md'}
      accessibilityLabel={accessibilityLabel ?? label}
      isDisabled={disabled}
      isLoading={loading}
      onPress={onPress}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      style={style}
    >
      {loading
        ? <ButtonSpinner />
        : LeadingIcon && (
          <LeadingIcon
            size={iconSize}
            color={palette.primaryForeground}
            fill={leadingIconFilled ? palette.primaryForeground : 'none'}
            strokeWidth={2}
            accessible={false}
          />
        )}
      <ButtonText>{label}</ButtonText>
      {TrailingIcon && (
        <TrailingIcon
          size={iconSize}
          color={palette.primaryForeground}
          fill={trailingIconFilled ? palette.primaryForeground : 'none'}
          strokeWidth={2}
          accessible={false}
        />
      )}
    </Button>
  );
}
