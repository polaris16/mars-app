'use client';
import { createTextarea } from '@gluestack-ui/core/textarea/creator';
import { tva, withStyleContext, type VariantProps } from '@gluestack-ui/utils/nativewind-utils';
import React from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { Typography } from '@/constants/typography';
import { useTheme } from '@/hooks/use-theme';

const SCOPE = 'TEXTAREA';

const UITextarea = createTextarea({
  Root: withStyleContext(View, SCOPE),
  Input: TextInput,
});

type TextareaVariant = 'muted' | 'surface' | 'outline';

const textareaStyle = tva({
  base: 'w-full overflow-hidden data-[focus=true]:outline-none data-[disabled=true]:opacity-50',
});

const textareaInputStyle = tva({
  base: 'w-full web:outline-none web:cursor-text web:data-[disabled=true]:cursor-not-allowed',
});

const staticStyles = StyleSheet.create({
  root: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 12,
  },
  input: {
    ...Typography.body,
    minHeight: 90,
    padding: 0,
    textAlignVertical: 'top',
  },
});

type ITextareaProps = Omit<React.ComponentPropsWithoutRef<typeof UITextarea>, 'context'> &
  VariantProps<typeof textareaStyle> & {
    className?: string;
    variant?: TextareaVariant;
  };

const Textarea = React.forwardRef<React.ComponentRef<typeof UITextarea>, ITextareaProps>(
  function Textarea({ className, variant = 'muted', isInvalid, style, ...props }, ref) {
    const { palette, highContrast } = useTheme();
    const backgroundColor =
      variant === 'muted' ? palette.muted : palette.surface;
    const borderColor = isInvalid
      ? palette.destructive
      : variant === 'outline'
        ? palette.controlBorder
        : highContrast
          ? palette.primary
          : 'transparent';

    return (
      <UITextarea
        ref={ref}
        isInvalid={isInvalid}
        {...props}
        className={textareaStyle({ class: className })}
        style={[staticStyles.root, { backgroundColor, borderColor }, style]}
        context={{ variant }}
      />
    );
  },
);

type ITextareaInputProps = React.ComponentPropsWithoutRef<typeof UITextarea.Input> &
  VariantProps<typeof textareaInputStyle> & {
    className?: string;
  };

const TextareaInput = React.forwardRef<
  React.ComponentRef<typeof UITextarea.Input>,
  ITextareaInputProps
>(function TextareaInput({ className, placeholderTextColor, style, ...props }, ref) {
  const { palette } = useTheme();

  return (
    <UITextarea.Input
      ref={ref}
      // gluestack defaults aria-label to "Input Field", and React Native reads aria-label before accessibilityLabel.
      aria-label={props['aria-label'] ?? props.accessibilityLabel}
      placeholderTextColor={placeholderTextColor ?? palette.placeholder}
      {...props}
      className={textareaInputStyle({ class: className })}
      style={[staticStyles.input, { color: palette.foreground }, style]}
    />
  );
});

Textarea.displayName = 'Textarea';
TextareaInput.displayName = 'TextareaInput';

export { Textarea, TextareaInput };
export type { TextareaVariant };
