import {
  useGestureEventsHandlersDefault,
  type BottomSheetBackdropProps,
  type GestureEventsHandlersHookType,
} from '@gorhom/bottom-sheet';
import { createContext, useContext, useEffect, useRef, useState, type PropsWithChildren, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions, type ScrollViewProps, type StyleProp, type ViewStyle } from 'react-native';
import { ReduceMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { DarkButton } from '@/components/ui/common/dark-button';
import { GlassCloseButton } from '@/components/ui/common/glass-surface';
import {
  BottomSheet as GluestackSheet,
  BottomSheetBackdrop as GluestackBackdrop,
  BottomSheetContent,
  BottomSheetPortal,
  type BottomSheetRef,
} from '@/components/ui/gluestack/bottomsheet';
import { Typography } from '@/constants/typography';
import { useAccessibility } from '@/hooks/use-accessibility';
import { createStyles } from '@/hooks/use-theme';
import { confirmDiscard } from '@/utils/confirm-discard';

export const SHEET_MAX_WIDTH = 540;
export const SHEET_PADDING = 20;

const headerControlSize = 44;
const headerPadding = 12;

type BottomSheetProps = PropsWithChildren<{
  visible: boolean;
  title?: string;
  onClose?: () => void;
  /** Intercepts close requests (button, backdrop, back key) when the parent controls closing with its own confirmation. */
  onRequestClose?: () => void;
  closeLabel?: string;
  closeDisabled?: boolean;
  headerRight?: ReactNode;
  dismissOnBackdropPress?: boolean;
  allowPanDownToClose?: boolean;
  avoidKeyboard?: boolean;
  expanded?: boolean;
  /** Fraction of the screen height, such as `2 / 3`. The sheet stays at least this tall and content fills the extra space. */
  heightRatio?: number;
  sheetStyle?: StyleProp<ViewStyle>;
  /** The sheet holds input that closing would lose, so the user is asked before it is dismissed. */
  hasUnsavedChanges?: boolean;
}>;

type SheetControls = Pick<
  BottomSheetProps,
  'title' | 'closeLabel' | 'closeDisabled' | 'headerRight' | 'dismissOnBackdropPress' | 'hasUnsavedChanges'
> & {
  hasCloseAction: boolean;
  customRequestClose: boolean;
  canPanConfirm: boolean;
  requestClose: () => void;
  setHeaderHeight: (height: number) => void;
  fill: boolean;
};

const SheetContext = createContext<SheetControls | null>(null);

function SheetHeader() {
  const styles = useStyles();
  const controls = useContext(SheetContext);
  if (!controls) return null;
  const {
    title,
    closeLabel = '关闭',
    closeDisabled = false,
    headerRight,
    hasCloseAction,
    requestClose,
    setHeaderHeight,
  } = controls;
  const showRightSlot = Boolean(headerRight) || Boolean(hasCloseAction && title);
  return (
    <View
      style={styles.header}
      onLayout={event => setHeaderHeight(event.nativeEvent.layout.height)}
      onAccessibilityEscape={hasCloseAction && !closeDisabled ? requestClose : undefined}
    >
      {hasCloseAction && (
        <GlassCloseButton accessibilityLabel={closeLabel} disabled={closeDisabled} onPress={requestClose} />
      )}
      {title ? (
        <View style={styles.titleSlot}>
          <Text accessibilityRole="header" dynamicTypeRamp="headline" style={styles.title}>{title}</Text>
        </View>
      ) : null}
      {showRightSlot ? <View style={styles.headerRight}>{headerRight}</View> : null}
    </View>
  );
}

function DimmedBackdrop(props: BottomSheetBackdropProps) {
  const controls = useContext(SheetContext);
  const dismissible = Boolean(controls?.dismissOnBackdropPress && controls?.hasCloseAction && !controls?.closeDisabled);
  const directClose = dismissible && !controls?.hasUnsavedChanges && !controls?.customRequestClose;
  return (
    <GluestackBackdrop
      {...props}
      opacity={0.45}
      pressBehavior={directClose ? 'close' : 'none'}
    >
      {dismissible && !directClose ? (
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={controls?.requestClose}
          accessible={false}
          importantForAccessibility="no"
        />
      ) : null}
    </GluestackBackdrop>
  );
}

// 有草稿或自定义确认时禁用直接下拉关闭，让面板回弹并保留内容，等待用户决定。
const useSheetGestures: GestureEventsHandlersHookType = () => {
  const { handleOnEnd: finishGesture, ...handlers } = useGestureEventsHandlersDefault();
  const controls = useContext(SheetContext);
  const confirm = controls?.canPanConfirm && !controls?.closeDisabled ? controls.requestClose : undefined;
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
};

export function BottomSheet({
  visible,
  title,
  onClose,
  onRequestClose,
  closeLabel,
  closeDisabled = false,
  headerRight,
  dismissOnBackdropPress = false,
  allowPanDownToClose,
  avoidKeyboard = false,
  expanded = false,
  heightRatio,
  sheetStyle,
  hasUnsavedChanges = false,
  children,
}: BottomSheetProps) {
  const styles = useStyles();
  const ref = useRef<BottomSheetRef>(null);
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const { reduceMotion, highContrast } = useAccessibility();
  const [containerHeight, setContainerHeight] = useState(height);
  const [headerHeight, setHeaderHeight] = useState(headerControlSize + headerPadding * 2);
  const available = Math.max(0, containerHeight - insets.top);
  const maxHeight = Math.max(0, available * 0.92 - headerHeight);
  const ratioHeight = heightRatio != null
    ? Math.min(maxHeight, Math.max(0, containerHeight * heightRatio - headerHeight))
    : 0;
  const minHeight = Math.max(ratioHeight, expanded ? Math.max(0, available * 0.48 - headerHeight) : 0);
  const fill = heightRatio != null;
  const marginHorizontal = Math.max(insets.left, insets.right, (width - SHEET_MAX_WIDTH) / 2);

  useEffect(() => {
    if (visible) ref.current?.open();
    else ref.current?.close();
  }, [visible]);

  const close = () => ref.current?.close();
  const hasCloseAction = Boolean(onClose || onRequestClose);
  const customRequestClose = Boolean(onRequestClose);
  const canPanClose = (allowPanDownToClose ?? hasCloseAction) && hasCloseAction;
  const canPanConfirm = canPanClose && (hasUnsavedChanges || customRequestClose);

  const requestClose = () => {
    if (!hasCloseAction || closeDisabled) return;
    if (onRequestClose) {
      onRequestClose();
      return;
    }
    if (!hasUnsavedChanges) return close();
    confirmDiscard({ title: '放弃已填写的内容？', discardLabel: '放弃', keepLabel: '继续编辑', onDiscard: close });
  };

  return (
    <SheetContext.Provider
      value={{
        title,
        closeLabel,
        closeDisabled,
        headerRight,
        dismissOnBackdropPress,
        hasUnsavedChanges,
        hasCloseAction,
        customRequestClose,
        canPanConfirm,
        requestClose,
        setHeaderHeight,
        fill,
      }}
    >
      <GluestackSheet ref={ref} onClose={visible ? onClose : undefined}>
        <BottomSheetPortal
          onRequestClose={requestClose}
          backdropComponent={DimmedBackdrop}
          handleComponent={title || hasCloseAction || headerRight ? SheetHeader : null}
          enableHandlePanningGesture={canPanClose && !closeDisabled}
          enablePanDownToClose={canPanClose && !hasUnsavedChanges && !customRequestClose && !closeDisabled}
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
            onAccessibilityEscape={hasCloseAction && !closeDisabled ? requestClose : undefined}
            style={[
              styles.content,
              fill && styles.contentFill,
              { maxHeight, minHeight, paddingBottom: insets.bottom + 20 },
              fill && { height: minHeight },
            ]}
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
  const fill = useContext(SheetContext)?.fill;
  return <ScrollView keyboardShouldPersistTaps="handled" {...props} style={[styles.scroll, fill && styles.scrollFill, style]} />;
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
  content: { paddingInline: SHEET_PADDING, gap: 12 },
  contentFill: { flexGrow: 1 },
  header: { paddingHorizontal: SHEET_PADDING, paddingVertical: headerPadding, flexDirection: 'row', alignItems: 'center', gap: 8 },
  titleSlot: { minWidth: 0, minHeight: headerControlSize, flex: 1, justifyContent: 'center' },
  title: { ...Typography.headline, color: palette.foreground, textAlign: 'center' },
  headerRight: { minWidth: headerControlSize, alignItems: 'flex-end', justifyContent: 'center' },
  scroll: { flexGrow: 0, flexShrink: 1 },
  scrollFill: { flexGrow: 1, flexShrink: 1 },
  fields: { gap: 12 },
  submit: { flexShrink: 0 },
}));
