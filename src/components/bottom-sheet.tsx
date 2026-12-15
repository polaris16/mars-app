import { Ionicons } from '@expo/vector-icons';
import { useEffect, useRef, useState, type PropsWithChildren } from 'react';
import { Animated as NativeAnimated, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View, type ScrollViewProps, type StyleProp, type ViewProps, type ViewStyle } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

import { BottomSlideModal } from '@/components/bottom-slide-modal';
import { ContentSurface } from '@/components/content-surface';
import { DarkButton } from '@/components/dark-button';
import { GlassPressable } from '@/components/glass-surface';
import { createStyles, usePalette } from '@/hooks/use-theme';
import { DIMMED_OPACITY } from '@/constants/interaction';
import { Typography } from '@/constants/typography';
import { confirmDiscard } from '@/utils/confirm-discard';

const headerControlSize = 44;
// A downward drag on the header closes the sheet once it has gone this far, or a third as far at this speed (pt per ms).
const DISMISS_DISTANCE = 80;
const DISMISS_SPEED = 0.8;

type BottomSheetProps = PropsWithChildren<{
  visible: boolean;
  title?: string;
  onClose?: () => void;
  closeLabel?: string;
  closeVariant?: 'text' | 'glass-icon';
  dismissOnBackdropPress?: boolean;
  avoidKeyboard?: boolean;
  expanded?: boolean;
  sheetStyle?: StyleProp<ViewStyle>;
  /** The sheet holds input that closing would lose, so the user is asked before it is dismissed. */
  hasUnsavedChanges?: boolean;
}>;

/** Closes the sheet, asking first when that would lose input. Returns whether it closed right away. */
function dismissSheet(onClose: () => void, hasUnsavedChanges: boolean) {
  if (!hasUnsavedChanges) {
    onClose();
    return true;
  }
  confirmDiscard({ title: '放弃已填写的内容？', discardLabel: '放弃', keepLabel: '继续编辑', onDiscard: onClose });
  return false;
}

export function BottomSheet({
  visible,
  title,
  onClose,
  closeLabel = '关闭',
  closeVariant = 'text',
  dismissOnBackdropPress = false,
  avoidKeyboard = false,
  expanded = false,
  sheetStyle,
  hasUnsavedChanges = false,
  children,
}: BottomSheetProps) {
  const styles = useStyles();
  const palette = usePalette();
  const [dragOffset] = useState(() => new NativeAnimated.Value(0));

  /** Every way of dismissing the sheet comes through here. Returns whether the sheet is closing now. */
  const requestClose = () => (onClose ? dismissSheet(onClose, hasUnsavedChanges) : false);
  // Where the touch on the header began. Only the touch handlers below read it.
  const dragStart = useRef({ x: 0, y: 0, time: 0 });
  const endDrag = (dismiss: boolean) => {
    // A sheet that is closing stays where the finger left it and continues down with the exit animation.
    if (dismiss && requestClose()) return;
    NativeAnimated.spring(dragOffset, { toValue: 0, bounciness: 0, useNativeDriver: false }).start();
  };
  const dragHandlers: ViewProps | undefined = onClose ? {
    onStartShouldSetResponderCapture: event => {
      dragStart.current = { x: event.nativeEvent.pageX, y: event.nativeEvent.pageY, time: Date.now() };
      return false;
    },
    // Only a mostly vertical downward drag, so taps on the close button still go through.
    onMoveShouldSetResponder: event => {
      const dy = event.nativeEvent.pageY - dragStart.current.y;
      return dy > 6 && dy > Math.abs(event.nativeEvent.pageX - dragStart.current.x);
    },
    onResponderMove: event => dragOffset.setValue(Math.max(0, event.nativeEvent.pageY - dragStart.current.y)),
    onResponderRelease: event => {
      const dy = event.nativeEvent.pageY - dragStart.current.y;
      const speed = dy / Math.max(1, Date.now() - dragStart.current.time);
      endDrag(dy > DISMISS_DISTANCE || (dy > DISMISS_DISTANCE / 3 && speed > DISMISS_SPEED));
    },
    onResponderTerminate: () => endDrag(false),
  } : undefined;

  useEffect(() => {
    if (visible) dragOffset.setValue(0);
  }, [dragOffset, visible]);

  const backdrop = onClose && dismissOnBackdropPress ? (
    <Pressable style={StyleSheet.absoluteFill} onPress={requestClose} accessible={false} importantForAccessibility="no" />
  ) : null;

  const sheet = (
    <NativeAnimated.View
      pointerEvents="box-none"
      style={[styles.dragLayer, { transform: [{ translateY: dragOffset }] }]}
    >
      <KeyboardAvoidingView
        pointerEvents="box-none"
        enabled={avoidKeyboard && Platform.OS === 'ios'}
        behavior="padding"
        style={styles.dock}
      >
        <ContentSurface
          accessibilityViewIsModal
          onAccessibilityEscape={requestClose}
          style={[styles.sheet, expanded && styles.expanded, sheetStyle]}
        >
          <SafeAreaView edges={['bottom']} style={styles.content}>
            {(title || onClose) && (
              // The dismiss control leads and the title is centred, as in a system sheet; dragging this bar down also dismisses.
              <View style={styles.header} {...dragHandlers}>
                {onClose && (closeVariant === 'glass-icon' ? (
                  <GlassPressable accessibilityLabel={closeLabel} onPress={requestClose} surfaceStyle={styles.glassClose}>
                    <Ionicons name="close" size={22} color={palette.foreground} accessible={false} />
                  </GlassPressable>
                ) : (
                  <Pressable
                    accessibilityRole="button"
                    onPress={requestClose}
                    style={({ pressed }) => [styles.close, pressed && styles.pressed]}
                  >
                    <Text dynamicTypeRamp="body" style={styles.closeLabel}>{closeLabel}</Text>
                  </Pressable>
                ))}
                {title ? (
                  <View style={styles.titleSlot}>
                    <Text accessibilityRole="header" dynamicTypeRamp="headline" style={styles.title}>{title}</Text>
                  </View>
                ) : null}
                {/* As wide as the icon button, so the title is centred in the sheet. */}
                {onClose && title ? <View style={styles.headerBalance} /> : null}
              </View>
            )}
            {children}
          </SafeAreaView>
        </ContentSurface>
      </KeyboardAvoidingView>
    </NativeAnimated.View>
  );

  return (
    <BottomSlideModal visible={visible} onClose={onClose && requestClose} navigationBarTranslucent>
      <SafeAreaProvider>
        <SafeAreaView edges={['top', 'left', 'right']} style={styles.overlay}>
          {backdrop}
          {sheet}
        </SafeAreaView>
      </SafeAreaProvider>
    </BottomSlideModal>
  );
}

export function BottomSheetScrollView({ style, ...props }: ScrollViewProps) {
  const styles = useStyles();
  return <ScrollView keyboardShouldPersistTaps="handled" {...props} style={[styles.scroll, style]} />;
}

type BottomSheetFormProps = PropsWithChildren<{
  submitLabel: string;
  submitDisabled: boolean;
  onSubmit: () => void;
}>;

export function BottomSheetForm({ submitLabel, submitDisabled, onSubmit, children }: BottomSheetFormProps) {
  const styles = useStyles();
  return (
    <>
      <BottomSheetScrollView
        automaticallyAdjustContentInsets={false}
        bounces={false}
        overScrollMode="never"
        contentContainerStyle={styles.fields}
      >
        {children}
      </BottomSheetScrollView>
      <DarkButton size="large" label={submitLabel} disabled={submitDisabled} onPress={onSubmit} style={styles.submit} />
    </>
  );
}

const useStyles = createStyles(palette => ({
  overlay: { flex: 1, backgroundColor: 'rgba(17,17,17,0.35)' },
  dock: { flex: 1, alignItems: 'center', justifyContent: 'flex-end' },
  sheet: { width: '100%', maxWidth: 540, maxHeight: '92%', flexShrink: 1, borderRadius: 0, borderTopLeftRadius: 32, borderTopRightRadius: 32, overflow: 'hidden' },
  expanded: { minHeight: '48%' },
  content: { flexShrink: 1, padding: 20, paddingTop: 12, gap: 12 },
  dragLayer: { flex: 1 },
  header: { minHeight: headerControlSize, flexDirection: 'row', alignItems: 'center', gap: 8 },
  titleSlot: { minWidth: 0, minHeight: headerControlSize, flex: 1, justifyContent: 'center' },
  title: { ...Typography.headline, color: palette.foreground, textAlign: 'center' },
  headerBalance: { width: headerControlSize },
  glassClose: { width: headerControlSize, height: headerControlSize, borderRadius: headerControlSize / 2, alignItems: 'center', justifyContent: 'center' },
  close: { minWidth: headerControlSize, minHeight: headerControlSize, paddingHorizontal: 12, paddingVertical: 8, borderRadius: headerControlSize / 2, backgroundColor: palette.screen, alignItems: 'center', justifyContent: 'center' },
  closeLabel: { ...Typography.body, color: palette.foreground },
  pressed: { opacity: DIMMED_OPACITY },
  scroll: { flexGrow: 0, flexShrink: 1 },
  fields: { gap: 12 },
  submit: { flexShrink: 0 },
}));
