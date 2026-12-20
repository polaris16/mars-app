import type { PropsWithChildren, ReactNode } from 'react';
import { Text, View, useWindowDimensions, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { GlassCloseButton } from '@/components/ui/common/glass-surface';
import { Modal, ModalBackdrop, ModalContent } from '@/components/ui/gluestack/modal';
import { Typography } from '@/constants/typography';
import { useAccessibility } from '@/hooks/use-accessibility';
import { createStyles } from '@/hooks/use-theme';

const MODAL_MAX_WIDTH = {
  sm: 420,
  md: 540,
  lg: 640,
} as const;

const HEADER_CONTROL_SIZE = 44;

type AppModalProps = PropsWithChildren<{
  visible: boolean;
  onClose?: () => void;
  title?: string;
  closeLabel?: string;
  closeDisabled?: boolean;
  headerRight?: ReactNode;
  size?: keyof typeof MODAL_MAX_WIDTH;
  variant?: 'card' | 'media';
  dismissOnBackdropPress?: boolean;
  avoidKeyboard?: boolean;
  contentStyle?: StyleProp<ViewStyle>;
}>;

/**
 * Unified centered modal built on gluestack Modal, with dimmed backdrop, safe-area sizing,
 * and Apple Glass close controls.
 */
export function AppModal({
  visible,
  onClose,
  title,
  closeLabel = '关闭',
  closeDisabled = false,
  headerRight,
  size = 'md',
  variant = 'card',
  dismissOnBackdropPress = true,
  avoidKeyboard = false,
  contentStyle,
  children,
}: AppModalProps) {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const { reduceMotion, highContrast } = useAccessibility();
  const horizontalInset = Math.max(insets.left, insets.right, 16);
  const maxWidth = Math.max(0, Math.min(width - horizontalInset * 2, MODAL_MAX_WIDTH[size]));
  const maxHeight = Math.max(0, height - insets.top - insets.bottom - 32);
  const isMedia = variant === 'media';
  const handleClose = closeDisabled ? undefined : onClose;
  const motionProps = reduceMotion ? { entering: undefined, exiting: undefined } : {};

  return (
    <Modal
      isOpen={visible}
      onClose={handleClose}
      useRNModal
      animationPreset="none"
      closeOnOverlayClick={dismissOnBackdropPress && !closeDisabled}
      isKeyboardDismissable={!closeDisabled}
      avoidKeyboard={avoidKeyboard}
      size="full"
    >
      <ModalBackdrop {...motionProps} />
      <ModalContent
        {...motionProps}
        focusScope={false}
        onAccessibilityEscape={handleClose}
        style={[
          isMedia ? styles.mediaContent : styles.cardContent,
          !isMedia && highContrast && styles.highContrast,
          { width: maxWidth, maxWidth, maxHeight },
          contentStyle,
        ]}
      >
        {isMedia ? (
          onClose ? (
            <View style={styles.mediaHeader}>
              <GlassCloseButton accessibilityLabel={closeLabel} disabled={closeDisabled} onPress={onClose} />
            </View>
          ) : null
        ) : (title || onClose || headerRight) ? (
          <View style={styles.header}>
            {onClose ? (
              <GlassCloseButton accessibilityLabel={closeLabel} disabled={closeDisabled} onPress={onClose} />
            ) : title && headerRight ? (
              <View style={styles.headerSlot} />
            ) : null}
            {title ? (
              <View style={styles.titleSlot}>
                <Text accessibilityRole="header" dynamicTypeRamp="headline" style={styles.title}>{title}</Text>
              </View>
            ) : null}
            {headerRight || (onClose && title) ? (
              <View style={styles.headerSlot}>{headerRight}</View>
            ) : null}
          </View>
        ) : null}
        {children}
      </ModalContent>
    </Modal>
  );
}

const useStyles = createStyles(palette => ({
  cardContent: {
    borderRadius: 28,
    padding: 20,
    gap: 12,
    borderWidth: 0,
    backgroundColor: palette.surface,
    overflow: 'hidden',
  },
  highContrast: {
    borderWidth: 1,
    borderColor: palette.primary,
  },
  mediaContent: {
    borderRadius: 0,
    padding: 0,
    gap: 12,
    borderWidth: 0,
    backgroundColor: 'transparent',
    boxShadow: 'none',
    shadowOpacity: 0,
    elevation: 0,
    overflow: 'visible',
  },
  mediaHeader: {
    alignItems: 'flex-end',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  titleSlot: {
    minWidth: 0,
    minHeight: HEADER_CONTROL_SIZE,
    flex: 1,
    justifyContent: 'center',
  },
  title: {
    ...Typography.headline,
    color: palette.foreground,
    textAlign: 'center',
  },
  headerSlot: {
    minWidth: HEADER_CONTROL_SIZE,
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
}));
