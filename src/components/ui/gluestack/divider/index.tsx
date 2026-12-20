'use client';
import { tva, type VariantProps } from '@gluestack-ui/utils/nativewind-utils';
import React from 'react';
import { Platform, StyleSheet, View, type ViewProps } from 'react-native';

import { usePalette } from '@/hooks/use-theme';

const dividerStyle = tva({
  base: 'bg-border shrink-0',
  variants: {
    orientation: {
      vertical: 'w-px h-full',
      horizontal: 'h-px w-full',
    },
  },
  defaultVariants: {
    orientation: 'horizontal',
  },
});

const staticStyles = StyleSheet.create({
  horizontal: {
    height: StyleSheet.hairlineWidth,
    width: '100%',
    flexShrink: 0,
  },
  vertical: {
    width: 1,
    height: '100%',
    flexShrink: 0,
  },
});

type IDividerProps = ViewProps &
  VariantProps<typeof dividerStyle> & {
    className?: string;
    orientation?: 'horizontal' | 'vertical';
  };

const Divider = React.forwardRef<React.ComponentRef<typeof View>, IDividerProps>(
  function Divider({ className, orientation = 'horizontal', style, ...props }, ref) {
    const palette = usePalette();
    return (
      <View
        ref={ref}
        aria-orientation={orientation}
        role={Platform.OS === 'web' ? 'separator' : undefined}
        {...props}
        className={dividerStyle({ orientation, class: className })}
        style={[
          orientation === 'vertical' ? staticStyles.vertical : staticStyles.horizontal,
          { backgroundColor: palette.border },
          style,
        ]}
      />
    );
  },
);

Divider.displayName = 'Divider';

export { Divider };
