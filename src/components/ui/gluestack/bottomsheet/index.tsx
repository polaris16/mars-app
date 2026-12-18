'use client';
import { FocusScope } from '@gluestack-ui/utils/aria';
import { tva } from '@gluestack-ui/utils/nativewind-utils';
import { Overlay } from '@gluestack-ui/core/overlay/creator';
import GorhomBottomSheet, {
  BottomSheetBackdrop as GorhomBottomSheetBackdrop,
  BottomSheetFlatList as GorhomBottomSheetFlatList,
  BottomSheetFooter as GorhomBottomSheetFooter,
  BottomSheetHandle as GorhomBottomSheetHandle,
  BottomSheetTextInput as GorhomBottomSheetInput,
  BottomSheetScrollView as GorhomBottomSheetScrollView,
  BottomSheetSectionList as GorhomBottomSheetSectionList,
  BottomSheetView as GorhomBottomSheetView,
  useBottomSheet,
} from '@gorhom/bottom-sheet';
import { styled } from 'nativewind';
import React, {
  createContext,
  forwardRef,
  useCallback,
  useContext,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable as RNPressable,
  Text,
  View,
  type LayoutChangeEvent,
  type PressableProps,
  type TextInputProps,
  type TextProps,
} from 'react-native';
import {
  GestureHandlerRootView,
  Pressable as GGHPressable,
  type PressableEvent,
} from 'react-native-gesture-handler';

const bottomSheetBackdropStyle = tva({
  base: 'absolute inset-0 bg-black opacity-50',
});

const bottomSheetContentStyle = tva({
  base: 'px-4 gap-2',
});

const bottomSheetTriggerStyle = tva({
  base: 'p-4 rounded-lg border border-border/90',
});

const bottomSheetHandleStyle = tva({
  base: 'py-3 w-full items-center rounded-t-xl',
});

const bottomSheetItemStyle = tva({
  base: 'p-3 flex-row items-center rounded-sm w-full disabled:opacity-40 web:pointer-events-auto disabled:cursor-not-allowed hover:bg-accent/40 active:bg-accent/50 data-[focus=true]:bg-accent/20 web:data-[focus-visible=true]:bg-accent/40',
});
const bottomSheetItemTextStyle = tva({
  base: 'text-foreground font-normal text-sm',
});

const bottomSheetFooterStyle = tva({
  base: 'p-4 border-t border-border/90',
});

const bottomSheetTextInputStyle = tva({
  base: 'flex-1 text-foreground text-sm md:text-sm py-1 placeholder:text-muted-foreground  web:outline-none ios:leading-[0px] web:cursor-text  h-9 w-full flex-row items-center rounded-md border border-border dark:bg-input/30 bg-transparent shadow-xs overflow-hidden px-3 gap-2',
});

type BottomSheetContextValue = {
  bottomSheetRef: React.RefObject<GorhomBottomSheet | null>;
  handleClose: () => void;
  handleOpen: (index?: number) => void;
  isVisible: boolean;
  handleSheetChanges: (index: number) => void;
  currentIndex: number;
};

const BottomSheetContext = createContext<BottomSheetContextValue>({
  bottomSheetRef: { current: null },
  handleClose: () => { },
  handleOpen: () => { },
  isVisible: false,
  handleSheetChanges: () => { },
  currentIndex: -1,
});

export type BottomSheetRef = {
  open: (index?: number) => void;
  close: () => void;
  snapToIndex: (index: number) => void;
  expand: () => void;
  collapse: () => void;
};

type IBottomSheetRootProps = {
  defaultSnapIndex?: number;
  children?: React.ReactNode;
  onOpen?: () => void;
  onClose?: () => void;
  onChange?: (index: number) => void;
};

export const BottomSheet = forwardRef<BottomSheetRef, IBottomSheetRootProps>(
  ({ defaultSnapIndex = 0, onOpen, onClose, onChange, children }, ref) => {
    const bottomSheetRef = useRef<GorhomBottomSheet>(null);
    const [isVisible, setIsVisible] = useState(false);
    const [currentIndex, setCurrentIndex] = useState(-1);

    const handleOpen = useCallback(
      (index?: number) => {
        const targetIndex = index ?? defaultSnapIndex;
        setCurrentIndex(targetIndex);
        setIsVisible(true);
        onOpen?.();
      },
      [defaultSnapIndex, onOpen]
    );

    const handleClose = useCallback(() => {
      if (!isVisible) return;
      Keyboard.dismiss();
      // A dynamic sheet has no snap point at -1. Use Gorhom's close animation.
      bottomSheetRef.current?.close();
    }, [isVisible]);

    const handleSheetChanges = useCallback(
      (index: number) => {
        setCurrentIndex(index);
        onChange?.(index);
        if (index === -1) {
          setIsVisible(false);
          onClose?.();
        } else {
          setIsVisible(true);
        }
      },
      [onClose, onChange]
    );

    const snapToIndex = useCallback((index: number) => {
      if (bottomSheetRef.current) {
        bottomSheetRef.current.snapToIndex(index);
      } else {
        setCurrentIndex(index);
        setIsVisible(true);
      }
    }, []);

    const expand = useCallback(() => {
      bottomSheetRef.current?.expand();
    }, []);

    const collapse = useCallback(() => {
      bottomSheetRef.current?.collapse();
    }, []);

    useImperativeHandle(
      ref,
      () => ({
        open: handleOpen,
        close: handleClose,
        snapToIndex,
        expand,
        collapse,
      }),
      [handleOpen, handleClose, snapToIndex, expand, collapse]
    );

    const contextValue = useMemo(
      () => ({
        bottomSheetRef,
        handleClose,
        handleOpen,
        isVisible,
        handleSheetChanges,
        currentIndex,
      }),
      [handleClose, handleOpen, isVisible, handleSheetChanges, currentIndex]
    );

    return (
      <BottomSheetContext.Provider value={contextValue}>
        {children}
      </BottomSheetContext.Provider>
    );
  }
);

BottomSheet.displayName = 'BottomSheet';

const StyledGorhomBottomSheet = styled(GorhomBottomSheet, {
  className: 'style',
  backgroundClassName: 'backgroundStyle',
  handleIndicatorClassName: 'handleIndicatorStyle',
});

type IBottomSheetPortalProps = Omit<
  React.ComponentProps<typeof GorhomBottomSheet>,
  'ref' | 'index'
> & {
  className?: string;
  backgroundClassName?: string;
  handleIndicatorClassName?: string;
  onRequestClose?: () => void;
  avoidKeyboard?: boolean;
  onContainerLayout?: (event: LayoutChangeEvent) => void;
};

export const BottomSheetPortal = ({
  className,
  backgroundClassName,
  handleIndicatorClassName,
  enablePanDownToClose = true,
  enableDynamicSizing = false,
  snapPoints,
  onChange,
  onClose,
  onRequestClose,
  avoidKeyboard = false,
  onContainerLayout,
  ...props
}: IBottomSheetPortalProps) => {
  const { bottomSheetRef, handleSheetChanges, handleClose, isVisible, currentIndex } =
    useContext(BottomSheetContext);

  if (!isVisible) return null;

  // Gorhom tracks shared snap points on the UI thread.
  const validIndex =
    Array.isArray(snapPoints) && snapPoints.length > 0
      ? Math.min(currentIndex, snapPoints.length - 1)
      : currentIndex;

  return (
    <Overlay
      isOpen
      useRNModal
      animationPreset="none"
      isKeyboardDismissable={false}
      onRequestClose={onRequestClose ?? handleClose}
    >
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        enabled={avoidKeyboard && Platform.OS === 'ios'}
        behavior="padding"
      >
        {/* A native modal owns a separate gesture root, including on Android. */}
        <GestureHandlerRootView style={{ flex: 1 }} onLayout={onContainerLayout}>
          <StyledGorhomBottomSheet
            ref={bottomSheetRef}
            snapPoints={snapPoints}
            index={validIndex}
            enableDynamicSizing={enableDynamicSizing}
            onChange={(idx, position, type) => {
              if (idx !== -1) handleSheetChanges(idx);
              onChange?.(idx, position, type);
            }}
            onClose={() => {
              // Closing during the opening animation can leave the index at -1.
              handleSheetChanges(-1);
              onClose?.();
            }}
            enablePanDownToClose={enablePanDownToClose}
            className={className}
            backgroundClassName={`${backgroundClassName} bg-background border border-border/90 rounded-xl`}
            handleIndicatorClassName={`${handleIndicatorClassName} bg-primary`}
            {...props}
          >
            {props.children}
          </StyledGorhomBottomSheet>
        </GestureHandlerRootView>
      </KeyboardAvoidingView>
    </Overlay>
  );
};

export const BottomSheetTrigger = ({
  className,
  index,
  onPress,
  ...props
}: PressableProps & { className?: string; index?: number }) => {
  const { handleOpen } = useContext(BottomSheetContext);
  return (
    <RNPressable
      {...props}
      onPress={(e) => {
        onPress?.(e);
        handleOpen(index);
      }}
      className={bottomSheetTriggerStyle({ className })}
    >
      {props.children}
    </RNPressable>
  );
};

const StyledGorhomBottomSheetBackdrop = styled(GorhomBottomSheetBackdrop, {
  className: 'style',
});

type IBottomSheetBackdropProps = React.ComponentProps<
  typeof GorhomBottomSheetBackdrop
> & {
  className?: string;
};

export const BottomSheetBackdrop = ({
  disappearsOnIndex = -1,
  appearsOnIndex = 0,
  opacity = 0.5,
  className,
  pressBehavior = 'close',
  ...props
}: Partial<IBottomSheetBackdropProps>) => {
  const { animatedIndex, animatedPosition } = useBottomSheet();
  return (
    <StyledGorhomBottomSheetBackdrop
      animatedIndex={animatedIndex}
      animatedPosition={animatedPosition}
      className={bottomSheetBackdropStyle({ className })}
      disappearsOnIndex={disappearsOnIndex}
      appearsOnIndex={appearsOnIndex}
      opacity={opacity}
      pressBehavior={pressBehavior}
      {...props}
    />
  );
};

const StyledGorhomBottomSheetHandle = styled(GorhomBottomSheetHandle, {
  className: 'style',
  indicatorClassName: 'indicatorStyle',
});

type IBottomSheetHandleProps = React.ComponentProps<
  typeof GorhomBottomSheetHandle
> & {
  className?: string;
  indicatorClassName?: string;
};

export const BottomSheetDragIndicator = ({
  children,
  className,
  indicatorClassName,
  ...props
}: Partial<IBottomSheetHandleProps>) => {
  const { animatedIndex, animatedPosition } = useBottomSheet();
  return (
    <StyledGorhomBottomSheetHandle
      animatedIndex={animatedIndex}
      animatedPosition={animatedPosition}
      {...props}
      className={bottomSheetHandleStyle({ className })}
      indicatorClassName={indicatorClassName}
    >
      {children}
    </StyledGorhomBottomSheetHandle>
  );
};

const StyledGorhomBottomSheetView = styled(GorhomBottomSheetView, {
  className: 'style',
});

type IBottomSheetContentProps = React.ComponentProps<
  typeof GorhomBottomSheetView
> & {
  className?: string;
  focusScope?: boolean;
};

export const BottomSheetContent = ({
  className,
  focusScope = true,
  ...props
}: IBottomSheetContentProps) => {
  const { isVisible } = useContext(BottomSheetContext);

  const content = props.children;
  const wrappedContent =
    Platform.OS === 'web' && isVisible && focusScope ? (
      <FocusScope contain={isVisible} autoFocus restoreFocus>
        {content}
      </FocusScope>
    ) : (
      content
    );

  return (
    <StyledGorhomBottomSheetView
      {...props}
      className={bottomSheetContentStyle({ className })}
    >
      {wrappedContent}
    </StyledGorhomBottomSheetView>
  );
};

type IBottomSheetFooterProps = React.ComponentProps<
  typeof GorhomBottomSheetFooter
> & {
  className?: string;
  children?: React.ReactNode;
};

export const BottomSheetFooter = ({
  className,
  children,
  ...props
}: IBottomSheetFooterProps) => {
  return (
    <GorhomBottomSheetFooter {...props}>
      <View className={bottomSheetFooterStyle({ className })}>
        {children}
      </View>
    </GorhomBottomSheetFooter>
  );
};

// Web uses React Native's synthetic events; native uses Gesture Handler events.
type ItemHandler =
  | 'onHoverIn'
  | 'onHoverOut'
  | 'onPress'
  | 'onPressIn'
  | 'onPressOut'
  | 'onLongPress';
type ItemPressableProps = Omit<PressableProps, ItemHandler> & {
  [K in ItemHandler]?: (
    event: Parameters<NonNullable<PressableProps[K]>>[0] | PressableEvent
  ) => void;
};

type IBottomSheetItemProps = ItemPressableProps & {
  className?: string;
  closeOnSelect?: boolean;
};

const NativeItemPressable: React.FC<ItemPressableProps> = GGHPressable;
const StyledGGHPressable = styled(NativeItemPressable, {
  className: 'style',
});

export const BottomSheetItem = ({
  children,
  className,
  closeOnSelect = true,
  ...props
}: IBottomSheetItemProps) => {
  const { handleClose } = useContext(BottomSheetContext);

  const Pressable = Platform.OS === 'web' ? RNPressable : StyledGGHPressable;

  return (
    <Pressable
      {...props}
      className={bottomSheetItemStyle({ className })}
      onPress={(e) => {
        props.onPress?.(e);
        if (closeOnSelect) {
          handleClose();
        }
      }}
      role="button"
      accessibilityRole="button"
    >
      {children}
    </Pressable>
  );
};

type IBottomSheetItemTextProps = TextProps & {
  className?: string;
};

export const BottomSheetItemText = ({
  className,
  ...props
}: IBottomSheetItemTextProps) => {
  return (
    <Text {...props} className={bottomSheetItemTextStyle({ className })} />
  );
};

// Limit NativeWind's nested property lookup to the only mapped input prop.
const SheetInput: React.FC<TextInputProps> = GorhomBottomSheetInput;
const StyledGorhomBottomSheetInput = styled<
  React.FC<Pick<TextInputProps, 'style'>>,
  { className: 'style' }
>(SheetInput, { className: 'style' });

export const BottomSheetTextInput = ({
  className,
  ...props
}: TextInputProps) => {
  return (
    <StyledGorhomBottomSheetInput
      {...props}
      className={bottomSheetTextInputStyle({ className })}
    />
  );
};

// Scrollable components
export const BottomSheetScrollView = GorhomBottomSheetScrollView;
export const BottomSheetFlatList = GorhomBottomSheetFlatList;
export const BottomSheetSectionList = GorhomBottomSheetSectionList;
