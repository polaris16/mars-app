'use client';
import { createCheckbox } from '@gluestack-ui/core/checkbox/creator';
import { createIcon, PrimitiveIcon, Svg } from '@gluestack-ui/core/icon/creator';
import { tva, withStyleContext, type VariantProps } from '@gluestack-ui/utils/nativewind-utils';
import { styled } from 'nativewind';
import React from 'react';
import { Platform, Pressable, Text, View, type TextProps, type ViewProps } from 'react-native';

import { Typography } from '@/constants/typography';
import { usePalette } from '@/hooks/use-theme';

const UIIcon = createIcon({
  Root: PrimitiveIcon,
}) as React.ForwardRefExoticComponent<
  React.ComponentPropsWithoutRef<typeof PrimitiveIcon> &
    React.RefAttributes<React.ComponentRef<typeof Svg>>
>;

type CheckboxIndicatorStates = {
  checked?: boolean;
  invalid?: boolean;
  disabled?: boolean;
};

const IndicatorWrapper = React.forwardRef<
  React.ComponentRef<typeof View>,
  ViewProps & { states?: CheckboxIndicatorStates }
>(function IndicatorWrapper({ states, style, ...props }, ref) {
  const palette = usePalette();
  const checked = Boolean(states?.checked);
  const invalid = Boolean(states?.invalid);
  const colorStyle = {
    borderWidth: 1.5,
    backgroundColor: checked ? palette.primary : 'transparent',
    borderColor: invalid
      ? palette.destructive
      : checked
        ? palette.primary
        : palette.controlBorder,
  };
  return <View {...props} style={[colorStyle, style]} ref={ref} />;
});

const LabelWrapper = React.forwardRef<
  React.ComponentRef<typeof Text>,
  TextProps
>(function LabelWrapper({ ...props }, ref) {
  return <Text {...props} ref={ref} />;
});

const StyledUIIcon = styled(UIIcon, {
  className: 'style',
});

const IconWrapper = React.forwardRef<
  React.ComponentRef<typeof UIIcon>,
  React.ComponentPropsWithoutRef<typeof UIIcon> & ViewProps
>(function IconWrapper({ ...props }, ref) {
  return <StyledUIIcon {...props} ref={ref} />;
});

const SCOPE = 'CHECKBOX';

const UICheckbox = createCheckbox({
  Root: withStyleContext(Platform.OS === 'web' ? View : Pressable, SCOPE),
  Group: View,
  Icon: IconWrapper,
  Label: LabelWrapper,
  Indicator: IndicatorWrapper,
});

const checkboxStyle = tva({
  base: 'group/checkbox flex-row items-center justify-start gap-2 web:cursor-pointer data-[active=true]:opacity-65 data-[disabled=true]:cursor-not-allowed data-[disabled=true]:opacity-45',
});

const checkboxIndicatorStyle = tva({
  base: 'justify-center items-center w-4 h-4 shrink-0 border-[1.5px] border-input web:outline-none web:data-[focus-visible=true]:ring-[3px] web:data-[focus-visible=true]:ring-ring/50 web:data-[focus-visible=true]:border-ring data-[checked=true]:bg-primary data-[checked=true]:border-primary data-[invalid=true]:border-destructive data-[disabled=true]:cursor-not-allowed data-[disabled=true]:opacity-45',
  variants: {
    shape: {
      rounded: 'rounded',
      circle: 'rounded-full',
    },
  },
  defaultVariants: {
    shape: 'rounded',
  },
});

const checkboxLabelStyle = tva({
  base: 'web:select-none web:cursor-pointer data-[disabled=true]:cursor-not-allowed data-[disabled=true]:opacity-45',
});

const checkboxIconStyle = tva({
  base: 'text-primary-foreground fill-none h-3.5 w-3.5',
});

const CheckboxGroup = UICheckbox.Group;

type ICheckboxProps = React.ComponentPropsWithoutRef<typeof UICheckbox> &
  VariantProps<typeof checkboxStyle>;

const Checkbox = React.forwardRef<
  React.ComponentRef<typeof UICheckbox>,
  ICheckboxProps
>(function Checkbox({ className, ...props }, ref) {
  return (
    <UICheckbox
      className={checkboxStyle({ class: className })}
      // gluestack only reads aria-label, falling back to `value`.
      aria-label={props['aria-label'] ?? props.accessibilityLabel}
      {...props}
      context={{}}
      ref={ref}
    />
  );
});

type ICheckboxIndicatorProps = React.ComponentPropsWithoutRef<
  typeof UICheckbox.Indicator
> &
  VariantProps<typeof checkboxIndicatorStyle>;

const CheckboxIndicator = React.forwardRef<
  React.ComponentRef<typeof UICheckbox.Indicator>,
  ICheckboxIndicatorProps
>(function CheckboxIndicator({ className, shape = 'rounded', style, ...props }, ref) {
  return (
    <UICheckbox.Indicator
      className={checkboxIndicatorStyle({ shape, class: className })}
      style={[shape === 'circle' && { borderRadius: 9999 }, style]}
      {...props}
      ref={ref}
    />
  );
});

type ICheckboxLabelProps = React.ComponentPropsWithoutRef<
  typeof UICheckbox.Label
> &
  VariantProps<typeof checkboxLabelStyle>;

const CheckboxLabel = React.forwardRef<
  React.ComponentRef<typeof UICheckbox.Label>,
  ICheckboxLabelProps
>(function CheckboxLabel({ className, style, ...props }, ref) {
  const palette = usePalette();
  return (
    <UICheckbox.Label
      className={checkboxLabelStyle({ class: className })}
      style={[Typography.subhead, { color: palette.foreground }, style]}
      {...props}
      ref={ref}
    />
  );
});

type ICheckboxIconProps = React.ComponentPropsWithoutRef<
  typeof UICheckbox.Icon
> &
  VariantProps<typeof checkboxIconStyle>;

const CheckboxIcon = React.forwardRef<
  React.ComponentRef<typeof UICheckbox.Icon>,
  ICheckboxIconProps
>(function CheckboxIcon({ className, size, color, stroke, ...props }, ref) {
  const palette = usePalette();
  const iconColor = color ?? palette.primaryForeground;
  const iconStroke = stroke ?? palette.primaryForeground;

  if (typeof size === 'number') {
    return (
      <UICheckbox.Icon
        ref={ref}
        color={iconColor}
        stroke={iconStroke}
        {...props}
        className={checkboxIconStyle({ class: className })}
        size={size}
      />
    );
  } else if (
    (props.height !== undefined || props.width !== undefined) &&
    size === undefined
  ) {
    return (
      <UICheckbox.Icon
        ref={ref}
        color={iconColor}
        stroke={iconStroke}
        {...props}
        className={checkboxIconStyle({ class: className })}
      />
    );
  }

  return (
    <UICheckbox.Icon
      color={iconColor}
      stroke={iconStroke}
      className={checkboxIconStyle({ class: className })}
      {...props}
      ref={ref}
    />
  );
});

Checkbox.displayName = 'Checkbox';
CheckboxIndicator.displayName = 'CheckboxIndicator';
CheckboxLabel.displayName = 'CheckboxLabel';
CheckboxIcon.displayName = 'CheckboxIcon';

export {
  Checkbox, CheckboxGroup, CheckboxIcon, CheckboxIndicator,
  CheckboxLabel
};
