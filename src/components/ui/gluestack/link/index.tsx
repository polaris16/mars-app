'use client';
import { createLink } from '@gluestack-ui/core/link/creator';
import { tva, withStyleContext, type VariantProps } from '@gluestack-ui/utils/nativewind-utils';
import React from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { DIMMED_OPACITY, DISABLED_OPACITY } from '@/constants/interaction';
import { Typography } from '@/constants/typography';
import { usePalette } from '@/hooks/use-theme';

const SCOPE = 'LINK';

const UILink = createLink({
  Root: withStyleContext(Pressable, SCOPE),
  Text,
});

const linkStyle = tva({
  base: 'group/link web:cursor-pointer web:outline-none web:data-[focus-visible=true]:ring-2 web:data-[focus-visible=true]:ring-ring data-[disabled=true]:web:cursor-not-allowed',
});

const linkTextStyle = tva({
  base: 'web:select-none',
});

const staticStyles = StyleSheet.create({
  root: {
    minHeight: 44,
    justifyContent: 'center',
  },
  dimmed: {
    opacity: DIMMED_OPACITY,
  },
  disabled: {
    opacity: DISABLED_OPACITY,
  },
  text: {
    ...Typography.footnote,
  },
});

type ILinkProps = Omit<React.ComponentPropsWithoutRef<typeof UILink>, 'context'> &
  VariantProps<typeof linkStyle> & {
    className?: string;
  };

const Link = React.forwardRef<React.ComponentRef<typeof UILink>, ILinkProps>(
  function Link({ className, isDisabled, disabled: disabledProp, onPressIn, onPressOut, style, ...props }, ref) {
    const [pressed, setPressed] = React.useState(false);
    const disabled = Boolean(isDisabled || disabledProp);
    const isPressed = pressed && !disabled;

    const handlePressIn: PressableProps['onPressIn'] = event => {
      setPressed(true);
      onPressIn?.(event);
    };

    const handlePressOut: PressableProps['onPressOut'] = event => {
      setPressed(false);
      onPressOut?.(event);
    };

    // Pass a plain style array instead of a style callback so NativeWind v5 preserves styles on native.
    const resolvedStyle: StyleProp<ViewStyle> = [
      staticStyles.root,
      typeof style === 'function' ? style({ pressed: isPressed, hovered: false }) : style,
      isPressed ? staticStyles.dimmed : disabled && staticStyles.disabled,
    ];

    return (
      <UILink
        ref={ref}
        accessibilityRole={props.accessibilityRole ?? 'link'}
        {...props}
        isDisabled={disabled}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        className={linkStyle({ class: className })}
        style={resolvedStyle}
        context={{}}
      />
    );
  },
);

type ILinkTextProps = React.ComponentPropsWithoutRef<typeof UILink.Text> &
  VariantProps<typeof linkTextStyle> & {
    className?: string;
  };

const LinkText = React.forwardRef<React.ComponentRef<typeof UILink.Text>, ILinkTextProps>(
  function LinkText({ className, style, dynamicTypeRamp = 'footnote', ...props }, ref) {
    const palette = usePalette();
    return (
      <UILink.Text
        ref={ref}
        dynamicTypeRamp={dynamicTypeRamp}
        {...props}
        className={linkTextStyle({ class: className })}
        style={[staticStyles.text, { color: palette.selection }, style]}
      />
    );
  },
);

Link.displayName = 'Link';
LinkText.displayName = 'LinkText';

export { Link, LinkText };
