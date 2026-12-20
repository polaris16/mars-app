'use client';
import { createRadio } from '@gluestack-ui/core/radio/creator';
import { tva, withStyleContext, type VariantProps } from '@gluestack-ui/utils/nativewind-utils';
import React from 'react';
import {
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  type PressableProps,
  type StyleProp,
  type TextProps,
  type ViewProps,
  type ViewStyle,
} from 'react-native';

import { DIMMED_OPACITY, DISABLED_OPACITY } from '@/constants/interaction';
import { Typography } from '@/constants/typography';
import { usePalette } from '@/hooks/use-theme';

const SCOPE = 'RADIO';

type RadioStates = {
  checked?: boolean;
  invalid?: boolean;
  disabled?: boolean;
  active?: boolean;
};

type RootWrapperProps = Omit<PressableProps, 'style' | 'children'> & {
  children?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  states?: RadioStates;
};

const RootWrapper = React.forwardRef<React.ComponentRef<typeof View>, RootWrapperProps>(
  function RootWrapper({ states, style, children, ...props }, ref) {
    const stateStyle = states?.disabled
      ? staticStyles.disabled
      : states?.active
        ? staticStyles.dimmed
        : undefined;

    if (Platform.OS === 'web') {
      return (
        <View {...(props as ViewProps)} style={[style, stateStyle]} ref={ref}>
          {children}
        </View>
      );
    }

    return (
      <Pressable
        {...props}
        style={[style, stateStyle]}
        ref={ref as React.Ref<React.ComponentRef<typeof Pressable>>}
      >
        {children}
      </Pressable>
    );
  },
);

const IndicatorWrapper = React.forwardRef<
  React.ComponentRef<typeof View>,
  ViewProps & { states?: RadioStates }
>(function IndicatorWrapper({ states, style, ...props }, ref) {
  const palette = usePalette();
  const checked = Boolean(states?.checked);
  const invalid = Boolean(states?.invalid);
  const colorStyle = {
    backgroundColor: checked ? palette.primary : palette.surface,
    borderColor: invalid
      ? palette.destructive
      : checked
        ? palette.primary
        : palette.controlBorder,
  };
  return <View {...props} style={[staticStyles.indicator, colorStyle, style]} ref={ref} />;
});

const LabelWrapper = React.forwardRef<React.ComponentRef<typeof Text>, TextProps>(
  function LabelWrapper({ ...props }, ref) {
    return <Text {...props} ref={ref} />;
  },
);

type IconWrapperProps = ViewProps & {
  as?: React.ComponentType<{ size?: number; color?: string; stroke?: string }>;
  size?: number;
};

const IconWrapper = React.forwardRef<React.ComponentRef<typeof View>, IconWrapperProps>(
  function IconWrapper({ as: AsComponent, size, style, ...props }, ref) {
    const palette = usePalette();
    if (AsComponent) {
      return (
        <AsComponent
          size={size ?? 12}
          color={palette.primaryForeground}
          stroke={palette.primaryForeground}
        />
      );
    }
    return (
      <View
        {...props}
        ref={ref}
        style={[staticStyles.dot, { backgroundColor: palette.primaryForeground }, style]}
      />
    );
  },
);

const UIRadio = createRadio({
  Root: withStyleContext(RootWrapper, SCOPE),
  Group: View,
  Icon: IconWrapper,
  Indicator: IndicatorWrapper,
  Label: LabelWrapper,
});

const radioStyle = tva({
  base: 'group/radio flex-row items-center web:cursor-pointer data-[active=true]:opacity-65 data-[disabled=true]:cursor-not-allowed data-[disabled=true]:opacity-45',
});

const radioGroupStyle = tva({
  base: '',
});

const radioIndicatorStyle = tva({
  base: 'justify-center items-center rounded-full border border-input shrink-0 web:outline-none web:data-[focus-visible=true]:ring-2 web:data-[focus-visible=true]:ring-ring data-[checked=true]:bg-primary data-[checked=true]:border-primary data-[invalid=true]:border-destructive',
});

const radioLabelStyle = tva({
  base: 'web:select-none web:cursor-pointer',
});

const radioIconStyle = tva({
  base: 'rounded-full',
});

const staticStyles = StyleSheet.create({
  indicator: {
    width: 20,
    height: 20,
    borderRadius: 9999,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 9999,
  },
  dimmed: {
    opacity: DIMMED_OPACITY,
  },
  disabled: {
    opacity: DISABLED_OPACITY,
  },
});

type IRadioGroupProps = React.ComponentPropsWithoutRef<typeof UIRadio.Group> &
  VariantProps<typeof radioGroupStyle> & {
    className?: string;
  };

const RadioGroup = React.forwardRef<React.ComponentRef<typeof UIRadio.Group>, IRadioGroupProps>(
  function RadioGroup({ className, ...props }, ref) {
    return (
      <UIRadio.Group
        ref={ref}
        aria-label={props['aria-label'] ?? props.accessibilityLabel}
        {...props}
        className={radioGroupStyle({ class: className })}
      />
    );
  },
);

type IRadioProps = Omit<React.ComponentPropsWithoutRef<typeof UIRadio>, 'context'> &
  VariantProps<typeof radioStyle> & {
    className?: string;
  };

const Radio = React.forwardRef<React.ComponentRef<typeof UIRadio>, IRadioProps>(
  function Radio({ className, ...props }, ref) {
    return (
      <UIRadio
        ref={ref}
        aria-label={props['aria-label'] ?? props.accessibilityLabel}
        {...props}
        className={radioStyle({ class: className })}
        context={{}}
      />
    );
  },
);

type IRadioIndicatorProps = React.ComponentPropsWithoutRef<typeof UIRadio.Indicator> &
  VariantProps<typeof radioIndicatorStyle> & {
    className?: string;
  };

const RadioIndicator = React.forwardRef<
  React.ComponentRef<typeof UIRadio.Indicator>,
  IRadioIndicatorProps
>(function RadioIndicator({ className, ...props }, ref) {
  return (
    <UIRadio.Indicator
      ref={ref}
      {...props}
      className={radioIndicatorStyle({ class: className })}
    />
  );
});

type IRadioLabelProps = React.ComponentPropsWithoutRef<typeof UIRadio.Label> &
  VariantProps<typeof radioLabelStyle> & {
    className?: string;
  };

const RadioLabel = React.forwardRef<React.ComponentRef<typeof UIRadio.Label>, IRadioLabelProps>(
  function RadioLabel({ className, style, ...props }, ref) {
    const palette = usePalette();
    return (
      <UIRadio.Label
        ref={ref}
        {...props}
        className={radioLabelStyle({ class: className })}
        style={[Typography.body, { color: palette.foreground }, style]}
      />
    );
  },
);

type IRadioIconProps = React.ComponentPropsWithoutRef<typeof UIRadio.Icon> &
  VariantProps<typeof radioIconStyle> & {
    className?: string;
  };

const RadioIcon = React.forwardRef<React.ComponentRef<typeof UIRadio.Icon>, IRadioIconProps>(
  function RadioIcon({ className, ...props }, ref) {
    return (
      <UIRadio.Icon
        ref={ref}
        {...props}
        className={radioIconStyle({ class: className })}
      />
    );
  },
);

Radio.displayName = 'Radio';
RadioGroup.displayName = 'RadioGroup';
RadioIndicator.displayName = 'RadioIndicator';
RadioLabel.displayName = 'RadioLabel';
RadioIcon.displayName = 'RadioIcon';

export { Radio, RadioGroup, RadioIcon, RadioIndicator, RadioLabel };
