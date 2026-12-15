'use client';
import React, { useCallback, useState, useEffect, useRef } from 'react';
import {
  View,
  Pressable,
  Text,
  Image as RNImage,
  Dimensions,
  TouchableOpacity,
  FlatList,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withTiming,
  interpolate,
  Extrapolation,
  FadeIn,
  FadeOut,
  Easing,
  runOnJS,
} from 'react-native-reanimated';
import { tva } from '@gluestack-ui/utils/nativewind-utils';
import {
  Gesture,
  GestureDetector,
  GestureHandlerRootView,
} from 'react-native-gesture-handler';
import { Overlay } from '@gluestack-ui/core/overlay/creator';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

const AnimatedView = Animated.createAnimatedComponent(View);
const AnimatedImage = Animated.createAnimatedComponent(RNImage);

const imageViewerStyle = tva({
  base: 'w-full',
});

const imageViewerModalStyle = tva({
  base: 'flex-1 bg-[#000]/50',
});

const imageViewerContentStyle = tva({
  base: 'flex-1 justify-center items-center overflow-hidden web:flex web:justify-center web:items-center',
});

const imageViewerCloseButtonStyle = tva({
  base: 'absolute top-12 right-4 z-50 w-10 h-10 rounded-full bg-black/60 justify-center items-center',
});

const imageViewerNavigationStyle = tva({
  base: 'absolute inset-0 flex-row justify-between items-center px-2',
});

const imageViewerNavButtonStyle = tva({
  base: 'w-12 h-12 rounded-full bg-black/50 justify-center items-center',
});

const imageViewerCounterStyle = tva({
  base: 'absolute bottom-12 left-0 right-0 items-center',
});

const imageViewerCounterTextStyle = tva({
  base: 'text-white text-sm font-medium bg-black/60 px-4 py-2 rounded-full',
});

interface ImageItem {
  url: string;
  alt?: string;
}

interface ImageViewerProps {
  images: ImageItem[];
  defaultOpen?: boolean;
  isOpen?: boolean;
  onOpenChange?: (isOpen: boolean) => void;
  onIndexChange?: (index: number) => void;
  initialIndex?: number;
  children?: React.ReactNode;
}

interface ImageViewerTriggerProps {
  children: React.ReactNode;
  onPress?: () => void;
}

// Context for ImageViewer - with default values to prevent errors
interface ImageViewerContextType {
  images: ImageItem[];
  currentIndex: number;
  isOpen: boolean;
  open: () => void;
  close: () => void;
  goNext: () => void;
  goPrevious: () => void;
}

const ImageViewerContext = React.createContext<ImageViewerContextType>({
  images: [],
  currentIndex: 0,
  isOpen: false,
  open: () => {},
  close: () => {},
  goNext: () => {},
  goPrevious: () => {},
});

const useImageViewerContext = () => {
  const context = React.useContext(ImageViewerContext);
  return context;
};

interface ZoomableImageHandle {
  resetZoom: () => void;
  isZoomed: () => boolean;
}

// Single Zoomable Image Component
const ZoomableImage = React.memo(
  React.forwardRef(function ZoomableImage(
    {
      image,
      isZoomed,
      onSwipeLeft,
      onSwipeRight,
      onDismiss,
      onZoomChange,
    }: {
      image: ImageItem;
      isZoomed: boolean;
      onSwipeLeft: () => void;
      onSwipeRight: () => void;
      onDismiss: () => void;
      onZoomChange?: (isZoomed: boolean) => void;
    },
    ref: React.ForwardedRef<ZoomableImageHandle>
  ) {
    const scale = useSharedValue(1);
    const savedScale = useSharedValue(1);
    const translateX = useSharedValue(0);
    const translateY = useSharedValue(0);
    const savedTranslateX = useSharedValue(0);
    const savedTranslateY = useSharedValue(0);
    const dismissProgress = useSharedValue(0);
    const opacity = useSharedValue(1);

    // Sync the newly active image without reading a shared value during render.
    useEffect(() => {
      onZoomChange?.(savedScale.get() > 1);
    }, [savedScale, onZoomChange]);

    // Expose reset method to parent
    React.useImperativeHandle(ref, () => ({
      resetZoom: () => {
        scale.set(1);
        savedScale.set(1);
        translateX.set(0);
        translateY.set(0);
        savedTranslateX.set(0);
        savedTranslateY.set(0);
        onZoomChange?.(false);
      },
      isZoomed: () => scale.get() > 1,
    }));

    const animateZoomReset = () => {
      'worklet';
      scale.set(withSpring(1));
      savedScale.set(1);
      translateX.set(withSpring(0));
      translateY.set(withSpring(0));
      savedTranslateX.set(0);
      savedTranslateY.set(0);
      if (onZoomChange) runOnJS(onZoomChange)(false);
    };

    const pinchGesture = Gesture.Pinch()
      .onUpdate((event) => {
        scale.set(savedScale.get() * event.scale);
      })
      .onEnd(() => {
        const zoom = scale.get();
        if (zoom < 1) {
          animateZoomReset();
        } else if (zoom > 4) {
          scale.set(withSpring(4));
          savedScale.set(4);
          if (onZoomChange) runOnJS(onZoomChange)(true);
        } else {
          savedScale.set(zoom);
          if (onZoomChange) runOnJS(onZoomChange)(zoom > 1);
        }
      });

    // Pan gesture for when zoomed - allows free movement with edge detection
    const panGesture = Gesture.Pan()
      .enabled(isZoomed)
      .onUpdate((event) => {
        // Calculate max translation bounds for zoomed image
        const maxTranslateX = ((scale.get() - 1) * SCREEN_WIDTH) / 2;
        const maxTranslateY = ((scale.get() - 1) * SCREEN_HEIGHT * 0.8) / 2;

        // Allow panning within bounds
        const newTranslateX = savedTranslateX.get() + event.translationX;
        const newTranslateY = savedTranslateY.get() + event.translationY;

        // Clamp to bounds
        translateX.set(
          Math.max(-maxTranslateX, Math.min(maxTranslateX, newTranslateX))
        );
        translateY.set(
          Math.max(-maxTranslateY, Math.min(maxTranslateY, newTranslateY))
        );
      })
      .onEnd((event) => {
        const maxTranslateX = ((scale.get() - 1) * SCREEN_WIDTH) / 2;

        // Check if at horizontal edge and swiped further (outer range offset)
        const isAtRightEdge = translateX.get() >= maxTranslateX - 5;
        const isAtLeftEdge = translateX.get() <= -maxTranslateX + 5;
        const swipeThreshold = 50;

        // If at edge and swiped with enough velocity/distance, navigate
        if (
          isAtLeftEdge &&
          event.translationX > swipeThreshold &&
          event.velocityX > 0
        ) {
          // At left edge, swiped right -> go to previous
          runOnJS(onSwipeRight)();
          animateZoomReset();
        } else if (
          isAtRightEdge &&
          event.translationX < -swipeThreshold &&
          event.velocityX < 0
        ) {
          // At right edge, swiped left -> go to next
          runOnJS(onSwipeLeft)();
          animateZoomReset();
        } else {
          // Save position within bounds
          savedTranslateX.set(translateX.get());
          savedTranslateY.set(translateY.get());
        }
      });

    // Vertical pan gesture for dismiss - only when NOT zoomed
    const dismissGesture = Gesture.Pan()
      .enabled(!isZoomed)
      .activeOffsetY([-10, 10]) // Activate only for vertical movement
      .failOffsetX([-20, 20]) // Fail if horizontal movement is too much
      .onUpdate((event) => {
        dismissProgress.set(Math.abs(event.translationY) / (SCREEN_HEIGHT * 0.3));
        translateY.set(event.translationY);
        opacity.set(
          interpolate(dismissProgress.get(), [0, 1], [1, 0.3], Extrapolation.CLAMP)
        );
      })
      .onEnd((event) => {
        if (Math.abs(event.translationY) > 120) {
          runOnJS(onDismiss)();
        } else {
          translateY.set(withSpring(0));
          opacity.set(withTiming(1, { duration: 200 }));
          dismissProgress.set(withTiming(0, { duration: 200 }));
        }
      });

    const lastTapX = useSharedValue(0);
    const lastTapY = useSharedValue(0);

    const doubleTapGesture = Gesture.Tap()
      .numberOfTaps(2)
      .onBegin((event) => {
        lastTapX.set(event.x);
        lastTapY.set(event.y);
      })
      .onEnd(() => {
        if (scale.get() > 1) {
          animateZoomReset();
        } else {
          const zoomScale = 2.5;
          scale.set(withSpring(zoomScale));
          savedScale.set(zoomScale);

          const centerX = SCREEN_WIDTH / 2;
          const centerY = SCREEN_HEIGHT * 0.4;
          const deltaX = centerX - lastTapX.get();
          const deltaY = centerY - lastTapY.get();
          const targetX = (deltaX * zoomScale) / zoomScale;
          const targetY = (deltaY * zoomScale) / zoomScale;

          translateX.set(withSpring(targetX));
          translateY.set(withSpring(targetY));
          savedTranslateX.set(targetX);
          savedTranslateY.set(targetY);
          if (onZoomChange) runOnJS(onZoomChange)(true);
        }
      });

    const composedGesture = Gesture.Race(
      doubleTapGesture,
      Gesture.Simultaneous(
        pinchGesture,
        Gesture.Exclusive(panGesture, dismissGesture)
      )
    );

    const animatedStyle = useAnimatedStyle(() => ({
      transform: [
        { translateX: translateX.get() },
        { translateY: translateY.get() },
        { scale: scale.get() },
      ],
      opacity: opacity.get(),
    }));

    return (
      <GestureDetector gesture={composedGesture}>
        <AnimatedImage
          source={{ uri: image.url }}
          alt={image.alt}
          resizeMode="contain"
          style={[
            { width: SCREEN_WIDTH, height: SCREEN_HEIGHT * 0.8 },
            animatedStyle,
          ]}
        />
      </GestureDetector>
    );
  })
);

// FlatList-based Image Gallery Component
const SlidableImageGallery = React.memo(function SlidableImageGallery({
  images,
  currentIndex,
  onIndexChange,
  onDismiss,
}: {
  images: ImageItem[];
  currentIndex: number;
  onIndexChange: (index: number) => void;
  onDismiss: () => void;
}) {
  const flatListRef = useRef<FlatList<ImageItem>>(null);
  const [localIndex, setLocalIndex] = useState(currentIndex);
  const scrollOffsetRef = useRef(0);
  const imageRefsRef = useRef(new Map<number, ZoomableImageHandle>());
  const [isCurrentImageZoomed, setIsCurrentImageZoomed] = useState(false);

  // Handle zoom change from current image
  const handleZoomChange = useCallback((isZoomed: boolean) => {
    setIsCurrentImageZoomed(isZoomed);
  }, []);

  // Track previous currentIndex to detect external changes
  const prevCurrentIndexRef = useRef(currentIndex);

  // Scroll to index when currentIndex changes from outside (button press)
  useEffect(() => {
    // Only scroll if currentIndex changed externally (not from manual scroll)
    if (currentIndex !== prevCurrentIndexRef.current && flatListRef.current) {
      // Reset zoom on current image before scrolling to new one
      const currentImageRef = imageRefsRef.current.get(localIndex);
      if (currentImageRef?.resetZoom) {
        currentImageRef.resetZoom();
      }

      flatListRef.current.scrollToIndex({
        index: currentIndex,
        animated: true,
      });
      setLocalIndex(currentIndex);
      prevCurrentIndexRef.current = currentIndex;
    }
  }, [currentIndex, localIndex]);

  // Handle scroll - track position without updating state
  const handleScroll = useCallback((event: NativeSyntheticEvent<NativeScrollEvent>) => {
    scrollOffsetRef.current = event.nativeEvent.contentOffset.x;
  }, []);

  // Handle scroll end - update index when scroll completes
  const handleMomentumScrollEnd = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      const contentOffsetX = event.nativeEvent.contentOffset.x;
      const newIndex = Math.round(contentOffsetX / SCREEN_WIDTH);

      if (
        newIndex !== localIndex &&
        newIndex >= 0 &&
        newIndex < images.length
      ) {
        setLocalIndex(newIndex);
        prevCurrentIndexRef.current = newIndex; // Update ref to prevent effect from scrolling back
        onIndexChange(newIndex);
      }
    },
    [localIndex, images.length, onIndexChange]
  );

  const goNext = useCallback(() => {
    if (currentIndex < images.length - 1) {
      onIndexChange(currentIndex + 1);
    }
  }, [currentIndex, images.length, onIndexChange]);

  const goPrevious = useCallback(() => {
    if (currentIndex > 0) {
      onIndexChange(currentIndex - 1);
    }
  }, [currentIndex, onIndexChange]);

  // Render each image item
  const renderItem = useCallback(
    ({ item, index }: { item: ImageItem; index: number }) => (
      <View style={{ width: SCREEN_WIDTH, height: SCREEN_HEIGHT * 0.8 }}>
        <ZoomableImage
          ref={(ref) => {
            if (ref) {
              imageRefsRef.current.set(index, ref);
            } else {
              imageRefsRef.current.delete(index);
            }
          }}
          image={item}
          isZoomed={index === localIndex && isCurrentImageZoomed}
          onSwipeLeft={goNext}
          onSwipeRight={goPrevious}
          onDismiss={onDismiss}
          onZoomChange={index === localIndex ? handleZoomChange : undefined}
        />
      </View>
    ),
    [localIndex, isCurrentImageZoomed, goNext, goPrevious, onDismiss, handleZoomChange]
  );

  // Get item layout for better performance
  const getItemLayout = useCallback(
    (_: ArrayLike<ImageItem> | null | undefined, index: number) => ({
      length: SCREEN_WIDTH,
      offset: SCREEN_WIDTH * index,
      index,
    }),
    []
  );

  const keyExtractor = useCallback(
    (item: ImageItem, index: number) => `image-${index}-${item.url}`,
    []
  );

  return (
    <View
      style={{ width: SCREEN_WIDTH, height: SCREEN_HEIGHT * 0.8 }}
      className="web:my-auto"
    >
      <FlatList
        ref={flatListRef}
        data={images}
        renderItem={renderItem}
        keyExtractor={keyExtractor}
        horizontal
        pagingEnabled={false}
        scrollEnabled={!isCurrentImageZoomed}
        showsHorizontalScrollIndicator={false}
        onScroll={handleScroll}
        onMomentumScrollEnd={handleMomentumScrollEnd}
        getItemLayout={getItemLayout}
        initialScrollIndex={currentIndex}
        bounces={true}
        scrollEventThrottle={16}
        decelerationRate="normal"
        snapToInterval={SCREEN_WIDTH}
        snapToAlignment="center"
        disableIntervalMomentum={true}
      />
    </View>
  );
});

// Main ImageViewer Component
type ViewRef = React.ComponentRef<typeof View>;
const ImageViewer = React.forwardRef<ViewRef, ImageViewerProps>(
  function ImageViewer(
    {
      images,
      defaultOpen = false,
      isOpen: controlledIsOpen,
      onOpenChange,
      onIndexChange,
      initialIndex = 0,
      children,
    },
    ref
  ) {
    const [uncontrolledIsOpen, setUncontrolledIsOpen] = useState(defaultOpen);
    const [currentIndex, setCurrentIndex] = useState(initialIndex);

    const isControlled = controlledIsOpen !== undefined;
    const isOpen = isControlled ? controlledIsOpen : uncontrolledIsOpen;

    useEffect(() => {
      onIndexChange?.(currentIndex);
    }, [currentIndex, onIndexChange]);

    const open = useCallback(() => {
      if (!isControlled) {
        setUncontrolledIsOpen(true);
      }
      onOpenChange?.(true);
    }, [isControlled, onOpenChange]);

    const close = useCallback(() => {
      if (!isControlled) {
        setUncontrolledIsOpen(false);
      }
      onOpenChange?.(false);
    }, [isControlled, onOpenChange]);

    const goNext = useCallback(() => {
      setCurrentIndex((prev) => Math.min(prev + 1, images.length - 1));
    }, [images.length]);

    const goPrevious = useCallback(() => {
      setCurrentIndex((prev) => Math.max(prev - 1, 0));
    }, []);

    const contextValue = React.useMemo(
      () => ({
        images,
        currentIndex,
        isOpen,
        open,
        close,
        goNext,
        goPrevious,
      }),
      [images, currentIndex, isOpen, open, close, goNext, goPrevious]
    );

    return (
      <View ref={ref} className={imageViewerStyle({})}>
        <ImageViewerContext.Provider value={contextValue}>
          {children}
        </ImageViewerContext.Provider>
      </View>
    );
  }
);

// Trigger Component
const ImageViewerTrigger = React.forwardRef<
  React.ElementRef<typeof Pressable>,
  ImageViewerTriggerProps
>(function ImageViewerTrigger({ children, onPress, ...props }, ref) {
  const { open } = useImageViewerContext();

  const handlePress = useCallback(() => {
    onPress?.();
    open();
  }, [onPress, open]);

  return (
    <Pressable ref={ref} onPress={handlePress} {...props}>
      {children}
    </Pressable>
  );
});

// Content Component (Uses gluestack Overlay for proper portal rendering)
// Context provider is placed INSIDE the Overlay so portaled content has access
const ImageViewerContent = React.forwardRef<
  ViewRef,
  { children?: React.ReactNode }
>(function ImageViewerContent({ children }, ref) {
  const context = useImageViewerContext();
  const { images, currentIndex, isOpen, close, goNext, goPrevious } = context;
  const currentImage = images[currentIndex];

  return (
    <Overlay
      isOpen={isOpen}
      onRequestClose={close}
      isKeyboardDismissable={true}
    >
      <ImageViewerContext.Provider value={context}>
        <GestureHandlerRootView style={{ flex: 1 }}>
          <AnimatedView
            entering={FadeIn.duration(300).easing(Easing.out(Easing.ease))}
            exiting={FadeOut.duration(200).easing(Easing.in(Easing.ease))}
            className={imageViewerModalStyle({})}
            style={{
              display: 'flex',
              justifyContent: 'center',
              alignItems: 'center',
            }}
          >
            <View
              ref={ref}
              className={imageViewerContentStyle({})}
              style={{
                width: '100%',
                height: '100%',
                display: 'flex',
                justifyContent: 'center',
                alignItems: 'center',
              }}
            >
              {currentImage && (
                <SlidableImageGallery
                  images={images}
                  currentIndex={currentIndex}
                  onIndexChange={(newIndex) => {
                    if (newIndex > currentIndex) {
                      goNext();
                    } else if (newIndex < currentIndex) {
                      goPrevious();
                    }
                  }}
                  onDismiss={close}
                />
              )}
              {children}
            </View>
          </AnimatedView>
        </GestureHandlerRootView>
      </ImageViewerContext.Provider>
    </Overlay>
  );
});

// Close Button Component
const ImageViewerCloseButton = React.forwardRef<
  React.ElementRef<typeof Pressable>,
  { className?: string }
>(function ImageViewerCloseButton({ className, ...props }, ref) {
  const { close } = useImageViewerContext();

  return (
    <TouchableOpacity
      ref={ref}
      onPress={close}
      className={imageViewerCloseButtonStyle({ class: className })}
      accessibilityLabel="Close image viewer"
      accessibilityRole="button"
      {...props}
    >
      <Text className="text-white text-xl font-bold">✕</Text>
    </TouchableOpacity>
  );
});

// Navigation Component
const ImageViewerNavigation = React.forwardRef<ViewRef, { className?: string }>(
  function ImageViewerNavigation({ className }, ref) {
    const { goPrevious, goNext, currentIndex, images } =
      useImageViewerContext();

    const canGoPrevious = currentIndex > 0;
    const canGoNext = currentIndex < images.length - 1;

    return (
      <View
        ref={ref}
        className={imageViewerNavigationStyle({ class: className })}
      >
        {canGoPrevious && (
          <TouchableOpacity
            onPress={goPrevious}
            className={imageViewerNavButtonStyle({})}
            accessibilityLabel="Previous image"
            accessibilityRole="button"
          >
            <Text className="text-white text-2xl font-bold">‹</Text>
          </TouchableOpacity>
        )}
        <View className="flex-1" />
        {canGoNext && (
          <TouchableOpacity
            onPress={goNext}
            className={imageViewerNavButtonStyle({})}
            accessibilityLabel="Next image"
            accessibilityRole="button"
          >
            <Text className="text-white text-2xl font-bold">›</Text>
          </TouchableOpacity>
        )}
      </View>
    );
  }
);

// Counter Component
const ImageViewerCounter = React.forwardRef<ViewRef, { className?: string }>(
  function ImageViewerCounter({ className }, ref) {
    const { currentIndex, images } = useImageViewerContext();

    return (
      <View ref={ref} className={imageViewerCounterStyle({ class: className })}>
        <Text className={imageViewerCounterTextStyle({})}>
          {currentIndex + 1} / {images.length}
        </Text>
      </View>
    );
  }
);

export {
  ImageViewer,
  ImageViewerTrigger,
  ImageViewerContent,
  ImageViewerCloseButton,
  ImageViewerNavigation,
  ImageViewerCounter,
};

export type { ImageItem, ImageViewerProps, ImageViewerTriggerProps };
