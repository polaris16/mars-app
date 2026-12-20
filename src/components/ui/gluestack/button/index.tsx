'use client';
import { createButton } from '@gluestack-ui/core/button/creator';
import { UIIcon } from '@gluestack-ui/core/icon/creator';
import { tva, useStyleContext, withStyleContext, type VariantProps } from '@gluestack-ui/utils/nativewind-utils';
import { styled } from 'nativewind';
import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import type { PaletteColors } from '@/constants/colors';
import { DIMMED_OPACITY, DISABLED_OPACITY } from '@/constants/interaction';
import { Typography } from '@/constants/typography';
import { useTheme } from '@/hooks/use-theme';

const SCOPE = 'BUTTON';

const StyledUIIcon = styled(UIIcon, { className: 'style' });

const UIButton = createButton({
  Root: withStyleContext(Pressable, SCOPE),
  Text,
  Group: View,
  Spinner: ActivityIndicator,
  Icon: StyledUIIcon,
});

type ButtonAction = 'primary' | 'secondary' | 'muted' | 'surface' | 'negative';
type ButtonVariant = 'solid' | 'outline' | 'link';
type ButtonSize = 'sm' | 'md' | 'lg';

type ButtonStyleContext = {
  action?: ButtonAction;
  variant?: ButtonVariant;
  size?: ButtonSize;
};

function getButtonColors(
  palette: PaletteColors,
  highContrast: boolean,
  action: ButtonAction,
  variant: ButtonVariant,
) {
  if (variant === 'link') {
    return {
      backgroundColor: 'transparent',
      borderColor: 'transparent',
      borderWidth: 0,
      foregroundColor:
        action === 'negative'
          ? palette.destructive
          : action === 'primary'
            ? palette.selection
            : palette.foreground,
    };
  }

  if (variant === 'outline') {
    return {
      backgroundColor: 'transparent',
      borderColor: action === 'negative' ? palette.destructive : palette.controlBorder,
      borderWidth: 1,
      foregroundColor: action === 'negative' ? palette.destructive : palette.foreground,
    };
  }

  switch (action) {
    case 'secondary':
      return {
        backgroundColor: palette.screen,
        borderColor: highContrast ? palette.primary : 'transparent',
        borderWidth: highContrast ? 1 : 0,
        foregroundColor: palette.foreground,
      };
    case 'muted':
      return {
        backgroundColor: palette.muted,
        borderColor: highContrast ? palette.primary : 'transparent',
        borderWidth: highContrast ? 1 : 0,
        foregroundColor: palette.foreground,
      };
    case 'surface':
      return {
        backgroundColor: palette.surface,
        borderColor: highContrast ? palette.primary : 'transparent',
        borderWidth: highContrast ? 1 : 0,
        foregroundColor: palette.foreground,
      };
    case 'negative':
      return {
        backgroundColor: palette.destructive,
        borderColor: 'transparent',
        borderWidth: 0,
        foregroundColor: palette.primaryForeground,
      };
    case 'primary':
    default:
      return {
        backgroundColor: palette.primary,
        borderColor: 'transparent',
        borderWidth: 0,
        foregroundColor: palette.primaryForeground,
      };
  }
}

const buttonStyle = tva({
  base: 'group/button flex-row items-center justify-center web:cursor-pointer web:outline-none web:data-[focus-visible=true]:ring-2 web:data-[focus-visible=true]:ring-ring data-[disabled=true]:web:cursor-not-allowed',
  variants: {
    variant: {
      solid: '',
      outline: '',
      link: '',
    },
  },
});

const buttonTextStyle = tva({
  base: 'web:select-none',
});

const buttonSpinnerStyle = tva({
  base: '',
});

const buttonIconStyle = tva({
  base: 'fill-none pointer-events-none',
});

const buttonGroupStyle = tva({
  base: 'flex-row items-center',
  variants: {
    space: {
      xs: 'gap-1',
      sm: 'gap-2',
      md: 'gap-3',
      lg: 'gap-4',
    },
  },
});

const staticStyles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 9999,
  },
  link: {
    borderRadius: 0,
    paddingHorizontal: 0,
  },
  sm: {
    minHeight: 44,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  md: {
    minHeight: 44,
    paddingHorizontal: 13,
    paddingVertical: 8,
  },
  lg: {
    minHeight: 52,
    paddingHorizontal: 24,
    paddingVertical: 12,
  },
  dimmed: {
    opacity: DIMMED_OPACITY,
  },
  disabled: {
    opacity: DISABLED_OPACITY,
  },
  textSm: {
    ...Typography.footnoteEmphasized,
    flexShrink: 1,
    textAlign: 'center',
  },
  textMd: {
    ...Typography.subheadEmphasized,
    flexShrink: 1,
    textAlign: 'center',
  },
  textLg: {
    ...Typography.headline,
    flexShrink: 1,
    textAlign: 'center',
  },
});

type IButtonProps = Omit<React.ComponentPropsWithoutRef<typeof UIButton>, 'context'> &
  VariantProps<typeof buttonStyle> & {
    className?: string;
    action?: ButtonAction;
    variant?: ButtonVariant;
    size?: ButtonSize;
    isLoading?: boolean;
  };

const Button = React.forwardRef<React.ComponentRef<typeof UIButton>, IButtonProps>(
  function Button(
    {
      className,
      action = 'primary',
      variant = 'solid',
      size = 'md',
      isDisabled,
      disabled: disabledProp,
      isLoading = false,
      accessibilityState,
      onPressIn,
      onPressOut,
      style,
      ...props
    },
    ref,
  ) {
    const { palette, highContrast } = useTheme();
    const [pressed, setPressed] = React.useState(false);
    const colors = getButtonColors(palette, highContrast, action, variant);
    const disabled = Boolean(isDisabled || disabledProp);
    const effectiveDisabled = disabled || isLoading;
    const isPressed = pressed && !effectiveDisabled;
    const mergedAccessibilityState = {
      ...accessibilityState,
      ...(isLoading ? { busy: true } : {}),
      ...(effectiveDisabled ? { disabled: true } : {}),
    };

    const handlePressIn: PressableProps['onPressIn'] = event => {
      setPressed(true);
      onPressIn?.(event);
    };

    const handlePressOut: PressableProps['onPressOut'] = event => {
      setPressed(false);
      onPressOut?.(event);
    };

    // NativeWind v5 wraps Pressable with `getStyledProps`, which puts a function `style`
    // inside an array (`[cssStyle, styleFn]`) and drops it on native. Always pass a plain style array.
    const resolvedStyle: StyleProp<ViewStyle> = [
      staticStyles.base,
      staticStyles[size],
      variant === 'link' && staticStyles.link,
      {
        backgroundColor: colors.backgroundColor,
        borderColor: colors.borderColor,
        borderWidth: colors.borderWidth,
      },
      typeof style === 'function' ? style({ pressed: isPressed, hovered: false }) : style,
      isLoading || isPressed ? staticStyles.dimmed : disabled && staticStyles.disabled,
    ];

    return (
      <UIButton
        ref={ref}
        accessibilityRole={props.accessibilityRole ?? 'button'}
        {...props}
        isDisabled={effectiveDisabled}
        disabled={effectiveDisabled}
        accessibilityState={mergedAccessibilityState}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        className={buttonStyle({ variant, class: className })}
        style={resolvedStyle}
        context={{ action, variant, size }}
      />
    );
  },
);

type IButtonTextProps = React.ComponentPropsWithoutRef<typeof UIButton.Text> &
  VariantProps<typeof buttonTextStyle> & {
    className?: string;
  };

const ButtonText = React.forwardRef<React.ComponentRef<typeof UIButton.Text>, IButtonTextProps>(
  function ButtonText({ className, style, dynamicTypeRamp, ...props }, ref) {
    const { palette, highContrast } = useTheme();
    const { action = 'primary', variant = 'solid', size = 'md' } =
      (useStyleContext(SCOPE) as ButtonStyleContext | undefined) ?? {};
    const colors = getButtonColors(palette, highContrast, action, variant);
    const textStyle = size === 'lg' ? staticStyles.textLg : size === 'sm' ? staticStyles.textSm : staticStyles.textMd;
    const ramp = dynamicTypeRamp ?? (size === 'lg' ? 'headline' : size === 'sm' ? 'footnote' : 'subheadline');

    return (
      <UIButton.Text
        ref={ref}
        dynamicTypeRamp={ramp}
        {...props}
        className={buttonTextStyle({ class: className })}
        style={[textStyle, { color: colors.foregroundColor }, style]}
      />
    );
  },
);

type IButtonSpinnerProps = React.ComponentPropsWithoutRef<typeof UIButton.Spinner> & {
  className?: string;
};

const ButtonSpinner = React.forwardRef<
  React.ComponentRef<typeof UIButton.Spinner>,
  IButtonSpinnerProps
>(function ButtonSpinner({ className, color, size = 'small', accessible = false, ...props }, ref) {
  const { palette, highContrast } = useTheme();
  const { action = 'primary', variant = 'solid' } =
    (useStyleContext(SCOPE) as ButtonStyleContext | undefined) ?? {};
  const colors = getButtonColors(palette, highContrast, action, variant);

  return (
    <UIButton.Spinner
      ref={ref}
      size={size}
      color={color ?? colors.foregroundColor}
      accessible={accessible}
      {...props}
      className={buttonSpinnerStyle({ class: className })}
    />
  );
});

type IButtonIconProps = React.ComponentPropsWithoutRef<typeof UIButton.Icon> &
  VariantProps<typeof buttonIconStyle> & {
    className?: string;
    color?: string;
    height?: number;
    width?: number;
  };

const ButtonIcon = React.forwardRef<React.ComponentRef<typeof UIButton.Icon>, IButtonIconProps>(
  function ButtonIcon({ className, color, stroke, ...props }, ref) {
    const { palette, highContrast } = useTheme();
    const { action = 'primary', variant = 'solid' } =
      (useStyleContext(SCOPE) as ButtonStyleContext | undefined) ?? {};
    const colors = getButtonColors(palette, highContrast, action, variant);

    return (
      <UIButton.Icon
        ref={ref}
        stroke={stroke ?? color ?? colors.foregroundColor}
        {...props}
        className={buttonIconStyle({ class: className })}
      />
    );
  },
);

type IButtonGroupProps = React.ComponentPropsWithoutRef<typeof UIButton.Group> &
  VariantProps<typeof buttonGroupStyle> & {
    className?: string;
  };

const ButtonGroup = React.forwardRef<React.ComponentRef<typeof UIButton.Group>, IButtonGroupProps>(
  function ButtonGroup({ className, space = 'md', ...props }, ref) {
    return (
      <UIButton.Group
        ref={ref}
        {...props}
        className={buttonGroupStyle({ space, class: className })}
      />
    );
  },
);

Button.displayName = 'Button';
ButtonText.displayName = 'ButtonText';
ButtonSpinner.displayName = 'ButtonSpinner';
ButtonIcon.displayName = 'ButtonIcon';
ButtonGroup.displayName = 'ButtonGroup';

export { Button, ButtonGroup, ButtonIcon, ButtonSpinner, ButtonText };
export type { ButtonAction, ButtonSize, ButtonVariant };
