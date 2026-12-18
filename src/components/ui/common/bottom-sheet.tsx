import { useGestureEventsHandlersDefault, type GestureEventsHandlersHookType } from '@gorhom/bottom-sheet';
import { createContext, useContext, useEffect, useRef, useState, type PropsWithChildren } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions, type ScrollViewProps, type StyleProp, type ViewStyle } from 'react-native';
import { ReduceMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { DarkButton } from '@/components/ui/common/dark-button';
import { GlassCloseButton } from '@/components/ui/common/glass-surface';
import {
  BottomSheet as GluestackSheet,
  BottomSheetContent,
  BottomSheetPortal,
  type BottomSheetRef,
} from '@/components/ui/gluestack/bottomsheet';
import { useGlassAccessibility } from '@/components/ui/gluestack/liquid-glass';
import { DIMMED_OPACITY } from '@/constants/interaction';
import { Typography } from '@/constants/typography';
import { createStyles } from '@/hooks/use-theme';
import { confirmDiscard } from '@/utils/confirm-discard';

const headerControlSize = 44;
const headerPadding = 12;

type BottomSheetProps = PropsWithChildren<{
  visible: boolean;
  title?: string;
  onClose?: () => void;
  closeLabel?: string;
  closeVariant?: 'text' | 'glass-icon';
  closePosition?: 'left' | 'right';
  dismissOnBackdropPress?: boolean;
  avoidKeyboard?: boolean;
  expanded?: boolean;
  sheetStyle?: StyleProp<ViewStyle>;
  /** The sheet holds input that closing would lose, so the user is asked before it is dismissed. */
  hasUnsavedChanges?: boolean;
}>;

type SheetControls = Pick<BottomSheetProps, 'title' | 'closeLabel' | 'closeVariant' | 'closePosition' | 'hasUnsavedChanges'> & {
  requestClose?: () => void;
  setHeaderHeight: (height: number) => void;
};

const SheetContext = createContext<SheetControls | null>(null);

function SheetHeader() {
  const styles = useStyles();
  const controls = useContext(SheetContext);
  if (!controls) return null;
  const { title, closeLabel = '关闭', closeVariant, closePosition, requestClose, setHeaderHeight } = controls;
  return (
    <View
      style={[styles.header, closePosition === 'right' && styles.headerReversed]}
      onLayout={event => setHeaderHeight(event.nativeEvent.layout.height)}
      onAccessibilityEscape={requestClose}
    >
      {requestClose && (closeVariant === 'glass-icon' ? (
        <GlassCloseButton accessibilityLabel={closeLabel} onPress={requestClose} />
      ) : (
        <Pressable accessibilityRole="button" onPress={requestClose} style={({ pressed }) => [styles.close, pressed && styles.pressed]}>
          <Text dynamicTypeRamp="body" style={styles.closeLabel}>{closeLabel}</Text>
        </Pressable>
      ))}
      {title ? (
        <View style={styles.titleSlot}>
          <Text accessibilityRole="header" dynamicTypeRamp="headline" style={styles.title}>{title}</Text>
        </View>
      ) : null}
      {requestClose && title ? <View style={styles.headerBalance} /> : null}
    </View>
  );
}

function TransparentBackdrop() {
  const controls = useContext(SheetContext);
  return <Pressable style={StyleSheet.absoluteFill} onPress={controls?.requestClose} accessible={false} importantForAccessibility="no" />;
}

// 有草稿时禁用直接下拉关闭，让面板回弹并保留表单，等待用户决定。
const useSheetGestures: GestureEventsHandlersHookType = () => {
  const { handleOnEnd: finishGesture, ...handlers } = useGestureEventsHandlersDefault();
  const controls = useContext(SheetContext);
  const confirm = controls?.hasUnsavedChanges ? controls.requestClose : undefined;
  return {
    ...handlers,
    handleOnEnd(source, event) {
      'worklet';
      finishGesture(source, event);
      if (confirm && (event.translationY > 80 || (event.translationY > 27 && event.velocityY > 800))) {
        scheduleOnRN(confirm);
      }
    },
  };
}

export function BottomSheet({
  visible,
  title,
  onClose,
  closeLabel,
  closeVariant,
  closePosition,
  dismissOnBackdropPress = false,
  avoidKeyboard = false,
  expanded = false,
  sheetStyle,
  hasUnsavedChanges = false,
  children,
}: BottomSheetProps) {
  const styles = useStyles();
  const ref = useRef<BottomSheetRef>(null);
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const { reduceMotion, highContrast } = useGlassAccessibility();
  const [containerHeight, setContainerHeight] = useState(height);
  const [headerHeight, setHeaderHeight] = useState(headerControlSize + headerPadding * 2);
  const available = Math.max(0, containerHeight - insets.top);
  const maxHeight = Math.max(0, available * 0.92 - headerHeight);
  const minHeight = expanded ? Math.max(0, available * 0.48 - headerHeight) : 0;
  const marginHorizontal = Math.max(insets.left, insets.right, (width - 540) / 2);

  useEffect(() => {
    if (visible) ref.current?.open();
    else ref.current?.close();
  }, [visible]);

  const close = () => ref.current?.close();
  const requestClose = () => {
    if (!onClose) return;
    if (!hasUnsavedChanges) return close();
    confirmDiscard({ title: '放弃已填写的内容？', discardLabel: '放弃', keepLabel: '继续编辑', onDiscard: close });
  };

  return (
    <SheetContext.Provider value={{ title, closeLabel, closeVariant, closePosition, hasUnsavedChanges, requestClose: onClose && requestClose, setHeaderHeight }}>
      <GluestackSheet ref={ref} onClose={visible ? onClose : undefined}>
        <BottomSheetPortal
          onRequestClose={requestClose}
          backdropComponent={dismissOnBackdropPress ? TransparentBackdrop : undefined}
          handleComponent={title || onClose ? SheetHeader : null}
          enableHandlePanningGesture={Boolean(onClose)}
          enablePanDownToClose={Boolean(onClose) && !hasUnsavedChanges}
          gestureEventsHandlersHook={useSheetGestures}
          enableContentPanningGesture={false}
          enableDynamicSizing
          avoidKeyboard={avoidKeyboard}
          onContainerLayout={event => setContainerHeight(event.nativeEvent.layout.height)}
          overrideReduceMotion={reduceMotion ? ReduceMotion.Always : ReduceMotion.System}
          containerStyle={{ marginHorizontal }}
          backgroundComponent={null}
          style={[styles.sheet, highContrast && styles.highContrast, sheetStyle]}
          accessible={false}
        >
          <BottomSheetContent
            focusScope={false}
            onAccessibilityEscape={requestClose}
            style={[styles.content, { maxHeight, minHeight, paddingBottom: insets.bottom + 20 }]}
          >
            {children}
          </BottomSheetContent>
        </BottomSheetPortal>
      </GluestackSheet>
    </SheetContext.Provider>
  );
}

export function BottomSheetScrollView({ style, ...props }: ScrollViewProps) {
  const styles = useStyles();
  return <ScrollView keyboardShouldPersistTaps="handled" {...props} style={[styles.scroll, style]} />;
}

type BottomSheetFormProps = PropsWithChildren<{
  submitLabel: string;
  submitDisabled: boolean;
  loading?: boolean;
  onSubmit: () => void;
}>;

export function BottomSheetForm({ submitLabel, submitDisabled, loading, onSubmit, children }: BottomSheetFormProps) {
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
      <DarkButton size="large" label={submitLabel} disabled={submitDisabled} loading={loading} onPress={onSubmit} style={styles.submit} />
    </>
  );
}

const useStyles = createStyles(palette => ({
  sheet: { backgroundColor: palette.surface, borderTopLeftRadius: 32, borderTopRightRadius: 32, overflow: 'hidden' },
  highContrast: { borderWidth: 1, borderColor: palette.primary },
  content: { paddingInline: 20, gap: 12 },
  header: { paddingHorizontal: 20, paddingVertical: headerPadding, flexDirection: 'row', alignItems: 'center', gap: 8 },
  headerReversed: { flexDirection: 'row-reverse' },
  titleSlot: { minWidth: 0, minHeight: headerControlSize, flex: 1, justifyContent: 'center' },
  title: { ...Typography.headline, color: palette.foreground, textAlign: 'center' },
  headerBalance: { width: headerControlSize },
  close: { minWidth: headerControlSize, minHeight: headerControlSize, paddingHorizontal: 12, paddingVertical: 8, borderRadius: headerControlSize / 2, backgroundColor: palette.screen, alignItems: 'center', justifyContent: 'center' },
  closeLabel: { ...Typography.body, color: palette.foreground },
  pressed: { opacity: DIMMED_OPACITY },
  scroll: { flexGrow: 0, flexShrink: 1 },
  fields: { gap: 12 },
  submit: { flexShrink: 0 },
}));
