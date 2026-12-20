'use client';
import { createAvatar } from '@gluestack-ui/core/avatar/creator';
import { tva, withStyleContext, type VariantProps } from '@gluestack-ui/utils/nativewind-utils';
import React from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';

import { Typography } from '@/constants/typography';
import { usePalette } from '@/hooks/use-theme';

const SCOPE = 'AVATAR';

const UIAvatar = createAvatar({
  Root: withStyleContext(View, SCOPE),
  Badge: View,
  Group: View,
  Image,
  FallbackText: Text,
});

type AvatarSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl';

const AVATAR_DIMENSIONS: Record<AvatarSize, number> = {
  xs: 24,
  sm: 32,
  md: 44,
  lg: 64,
  xl: 80,
  '2xl': 96,
};

const avatarStyle = tva({
  base: 'rounded-full justify-center items-center relative',
});

const avatarFallbackTextStyle = tva({
  base: 'text-center',
});

const avatarImageStyle = tva({
  base: 'h-full w-full rounded-full absolute',
});

const avatarBadgeStyle = tva({
  base: 'rounded-full absolute right-0 bottom-0 items-center justify-center',
});

const avatarGroupStyle = tva({
  base: 'flex-row-reverse relative',
});

const staticStyles = StyleSheet.create({
  root: {
    borderRadius: 9999,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  image: {
    width: '100%',
    height: '100%',
    borderRadius: 9999,
    position: 'absolute',
  },
  badge: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    borderRadius: 9999,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fallbackText: {
    ...Typography.headline,
    textAlign: 'center',
  },
});

type IAvatarProps = Omit<React.ComponentPropsWithoutRef<typeof UIAvatar>, 'context'> &
  VariantProps<typeof avatarStyle> & {
    className?: string;
    size?: AvatarSize;
  };

const Avatar = React.forwardRef<React.ComponentRef<typeof UIAvatar>, IAvatarProps>(
  function Avatar({ className, size = 'md', style, ...props }, ref) {
    const palette = usePalette();
    const dimension = AVATAR_DIMENSIONS[size];
    return (
      <UIAvatar
        ref={ref}
        {...props}
        className={avatarStyle({ class: className })}
        style={[
          staticStyles.root,
          { width: dimension, height: dimension, backgroundColor: palette.accentSubtle },
          style,
        ]}
        context={{ size }}
      />
    );
  },
);

type IAvatarImageProps = React.ComponentPropsWithoutRef<typeof UIAvatar.Image> &
  VariantProps<typeof avatarImageStyle> & {
    className?: string;
  };

const AvatarImage = React.forwardRef<React.ComponentRef<typeof UIAvatar.Image>, IAvatarImageProps>(
  function AvatarImage({ className, style, ...props }, ref) {
    return (
      <UIAvatar.Image
        ref={ref}
        {...props}
        className={avatarImageStyle({ class: className })}
        style={[staticStyles.image, style]}
      />
    );
  },
);

type IAvatarFallbackTextProps = React.ComponentPropsWithoutRef<typeof UIAvatar.FallbackText> &
  VariantProps<typeof avatarFallbackTextStyle> & {
    className?: string;
  };

const AvatarFallbackText = React.forwardRef<
  React.ComponentRef<typeof UIAvatar.FallbackText>,
  IAvatarFallbackTextProps
>(function AvatarFallbackText({ className, style, dynamicTypeRamp = 'headline', ...props }, ref) {
  const palette = usePalette();
  return (
    <UIAvatar.FallbackText
      ref={ref}
      dynamicTypeRamp={dynamicTypeRamp}
      {...props}
      className={avatarFallbackTextStyle({ class: className })}
      style={[staticStyles.fallbackText, { color: palette.foreground }, style]}
    />
  );
});

type IAvatarBadgeProps = React.ComponentPropsWithoutRef<typeof UIAvatar.Badge> &
  VariantProps<typeof avatarBadgeStyle> & {
    className?: string;
  };

const AvatarBadge = React.forwardRef<React.ComponentRef<typeof UIAvatar.Badge>, IAvatarBadgeProps>(
  function AvatarBadge({ className, style, ...props }, ref) {
    const palette = usePalette();
    return (
      <UIAvatar.Badge
        ref={ref}
        {...props}
        className={avatarBadgeStyle({ class: className })}
        style={[
          staticStyles.badge,
          { borderColor: palette.surface, backgroundColor: palette.primary },
          style,
        ]}
      />
    );
  },
);

type IAvatarGroupProps = React.ComponentPropsWithoutRef<typeof UIAvatar.Group> &
  VariantProps<typeof avatarGroupStyle> & {
    className?: string;
  };

const AvatarGroup = React.forwardRef<React.ComponentRef<typeof UIAvatar.Group>, IAvatarGroupProps>(
  function AvatarGroup({ className, ...props }, ref) {
    return (
      <UIAvatar.Group
        ref={ref}
        {...props}
        className={avatarGroupStyle({ class: className })}
      />
    );
  },
);

Avatar.displayName = 'Avatar';
AvatarImage.displayName = 'AvatarImage';
AvatarFallbackText.displayName = 'AvatarFallbackText';
AvatarBadge.displayName = 'AvatarBadge';
AvatarGroup.displayName = 'AvatarGroup';

export { Avatar, AvatarBadge, AvatarFallbackText, AvatarGroup, AvatarImage };
export type { AvatarSize };
