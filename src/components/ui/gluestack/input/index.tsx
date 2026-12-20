'use client';
import { UIIcon } from '@gluestack-ui/core/icon/creator';
import { createInput } from '@gluestack-ui/core/input/creator';
import { tva, useStyleContext, withStyleContext, type VariantProps } from '@gluestack-ui/utils/nativewind-utils';
import { styled } from 'nativewind';
import React from 'react';
import { Pressable, TextInput, View } from 'react-native';

import { Typography } from '@/constants/typography';
import { useInputHeight } from '@/hooks/use-input-height';
import { useTheme } from '@/hooks/use-theme';

const SCOPE = 'INPUT';

const StyledUIIcon = styled(UIIcon, { className: 'style' });

const UIInput = createInput({
  Root: withStyleContext(View, SCOPE),
  Icon: StyledUIIcon,
  Slot: Pressable,
  Input: TextInput,
});

type InputVariant = 'filled' | 'outline' | 'surface' | 'screen';

const inputStyle = tva({
  // A filled field like the system's: no outline at rest or on focus (the caret shows focus),
  // and the 1pt border only appears for errors or Increase Contrast. `bg-accent` is the `fill` color role.
  base: 'min-h-12 w-full flex-row items-center rounded-2xl border border-transparent bg-accent overflow-hidden data-[focus=true]:outline-none data-[invalid=true]:border-destructive data-[disabled=true]:opacity-50 px-3 gap-2',
});

const inputIconStyle = tva({
  base: 'justify-center items-center text-muted-foreground fill-none h-4 w-4',
});

const inputSlotStyle = tva({
  base: 'justify-center items-center web:disabled:cursor-not-allowed',
});

const inputFieldStyle = tva({
  base: 'flex-1 self-stretch text-foreground py-3 placeholder:text-muted-foreground web:outline-none web:cursor-text web:data-[disabled=true]:cursor-not-allowed',
});

type IInputProps = Omit<React.ComponentProps<typeof UIInput>, 'context'> &
  VariantProps<typeof inputStyle> & {
    className?: string;
    variant?: InputVariant;
  };

const Input = React.forwardRef<React.ComponentRef<typeof UIInput>, IInputProps>(
  function Input({ className, variant = 'filled', isInvalid, style, ...props }, ref) {
    const inputHeight = useInputHeight();
    const { palette, highContrast } = useTheme();

    const backgroundColor =
      variant === 'surface' || variant === 'outline'
        ? palette.surface
        : variant === 'screen'
          ? palette.screen
          : palette.fill;
    const borderColor = isInvalid
      ? palette.destructive
      : variant === 'outline'
        ? palette.controlBorder
        : highContrast
          ? palette.primary
          : 'transparent';
    const borderRadius = variant === 'outline' ? 12 : 16;

    return (
      <UIInput
        ref={ref}
        isInvalid={isInvalid}
        {...props}
        style={[{ minHeight: inputHeight, backgroundColor, borderColor, borderRadius }, style]}
        className={inputStyle({ class: className })}
        context={{ variant }}
      />
    );
  },
);

type IInputIconProps = React.ComponentProps<typeof UIInput.Icon> &
  VariantProps<typeof inputIconStyle> & {
    className?: string;
    height?: number;
    width?: number;
  };

const InputIcon = React.forwardRef<
  React.ComponentRef<typeof UIInput.Icon>,
  IInputIconProps
>(function InputIcon({ className, ...props }, ref) {
  return (
    <UIInput.Icon
      ref={ref}
      {...props}
      className={inputIconStyle({ class: className })}
    />
  );
});

type IInputSlotProps = React.ComponentProps<typeof UIInput.Slot> &
  VariantProps<typeof inputSlotStyle> & { className?: string };

const InputSlot = React.forwardRef<
  React.ComponentRef<typeof UIInput.Slot>,
  IInputSlotProps
>(function InputSlot({ className, ...props }, ref) {
  return (
    <UIInput.Slot
      ref={ref}
      {...props}
      className={inputSlotStyle({
        class: className,
      })}
    />
  );
});

type IInputFieldProps = React.ComponentProps<typeof UIInput.Input> &
  VariantProps<typeof inputFieldStyle> & { className?: string };

const InputField = React.forwardRef<
  React.ComponentRef<typeof UIInput.Input>,
  IInputFieldProps
>(function InputField({ className, placeholderTextColor, style, ...props }, ref) {
  const { palette } = useTheme();
  const { variant = 'filled' } =
    (useStyleContext(SCOPE) as { variant?: InputVariant } | undefined) ?? {};
  const defaultPlaceholderColor =
    variant === 'filled' ? palette.mutedForeground : palette.placeholder;

  return (
    <UIInput.Input
      ref={ref}
      // gluestack defaults aria-label to "Input Field", and React Native reads aria-label before accessibilityLabel.
      aria-label={props['aria-label'] ?? props.accessibilityLabel}
      placeholderTextColor={placeholderTextColor ?? defaultPlaceholderColor}
      {...props}
      style={[Typography.body, { color: palette.foreground, minWidth: 0 }, style]}
      className={inputFieldStyle({
        class: className,
      })}
    />
  );
});

Input.displayName = 'Input';
InputIcon.displayName = 'InputIcon';
InputSlot.displayName = 'InputSlot';
InputField.displayName = 'InputField';

export { Input, InputField, InputIcon, InputSlot };
export type { InputVariant };
