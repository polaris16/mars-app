'use client';
import { tva, type VariantProps } from '@gluestack-ui/utils/nativewind-utils';
import { styled } from 'nativewind';
import React from 'react';
import { ActivityIndicator, type ActivityIndicatorProps } from 'react-native';

import { usePalette } from '@/hooks/use-theme';

const StyledActivityIndicator = styled(ActivityIndicator, {
  className: 'style',
});

const spinnerStyle = tva({
  base: '',
});

type ISpinnerProps = ActivityIndicatorProps &
  VariantProps<typeof spinnerStyle> & {
    className?: string;
  };

const Spinner = React.forwardRef<
  React.ComponentRef<typeof ActivityIndicator>,
  ISpinnerProps
>(function Spinner({ className, color, size = 'small', ...props }, ref) {
  const palette = usePalette();
  return (
    <StyledActivityIndicator
      ref={ref}
      size={size}
      color={color ?? palette.mutedForeground}
      {...props}
      className={spinnerStyle({ class: className })}
    />
  );
});

Spinner.displayName = 'Spinner';

export { Spinner };
