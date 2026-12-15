'use client';
import React, { useEffect, useRef, useMemo } from 'react';
import { createTabs, TabsContext } from '@gluestack-ui/core/tabs/creator';
import { UIIcon } from '@gluestack-ui/core/icon/creator';
import {
  tva,
  withStyleContext,
  useStyleContext,
  type VariantProps,
} from '@gluestack-ui/utils/nativewind-utils';
import { styled } from 'nativewind';
import {
  Pressable, Text, View, FlatList, Platform,
  type NativeScrollEvent, type NativeSyntheticEvent,
} from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  useAnimatedScrollHandler,
  runOnJS,
  type SharedValue,
} from 'react-native-reanimated';
import { TabsAnimatedIndicator } from './TabsAnimatedIndicator';

const SCOPE = 'TABS';
const AnimatedView = Animated.createAnimatedComponent(View);
const AnimatedFlatList = Animated.createAnimatedComponent(FlatList<React.ReactNode>);
const TabsScrollContext = React.createContext<SharedValue<number> | undefined>(undefined);

function getTabValue(child: React.ReactNode) {
  return React.isValidElement<{ value?: string }>(child) ? child.props.value : undefined;
}
/** Styles */

const tabsStyle = tva({
  base: 'w-full gap-1',
});

const tabsListStyle = tva({
  base: 'flex relative z-10 bg-muted p-1 rounded-lg',
  variants: {
    orientation: {
      horizontal: 'flex-row',
      vertical: 'flex-col',
    },
  },
});

const tabsTriggerStyle = tva({
  base: 'justify-center relative z-30 items-center web:outline-none data-[disabled=true]:opacity-40 data-[focus-visible=true]:web:ring-2 data-[focus-visible=true]:web:ring-primary/20  px-3 py-1.5 flex-row gap-1',
  parentVariants: {
    variant: {
      underlined: '',
      filled: 'rounded-lg',
    },
  },
});

const tabsTriggerTextStyle = tva({
  base: 'text-foreground/70 data-[selected=true]:text-foreground font-medium data-[hover=true]:text-foreground/90 ',
 
});

const tabsTriggerIconStyle = tva({
  base: 'h-4 w-4 fill-none pointer-events-none shrink-0 text-foreground/70 data-[selected=true]:text-foreground',

});

const tabsContentStyle = tva({
  base: 'p-2 h-auto',
});

const tabsContentWrapperStyle = tva({
  base: 'overflow-hidden rounded-lg',
});

const tabsIndicatorStyle = tva({
  base: 'pointer-events-none',
  parentVariants: {
    variant: {
      underlined: 'border-b  border-primary',
      filled: 'bg-background z-20  rounded-lg',
    },
  },
});

/** Creator */

const Root = withStyleContext(View, SCOPE);

const StyledUIIcon = styled(UIIcon, {
  className: 'style',
});

const UITabs = createTabs({
  Root,
  List: View,
  Trigger: Pressable,
  Content: View,
  ContentWrapper: AnimatedView,
  TriggerText: Text,
  TriggerIcon: StyledUIIcon,
  Indicator: View,
});


/** Type definitions */

type ITabsProps = React.ComponentPropsWithoutRef<typeof UITabs> &
  VariantProps<typeof tabsStyle> & {
    variant?: 'underlined' | 'filled';
   
  };

type ITabsListProps = React.ComponentPropsWithoutRef<typeof UITabs.List>;

type ITabsTriggerProps = React.ComponentPropsWithoutRef<typeof UITabs.Trigger>;

type ITabsContentProps = React.ComponentPropsWithoutRef<typeof UITabs.Content>;

type ITabsContentWrapperProps = React.ComponentPropsWithoutRef<
  typeof UITabs.ContentWrapper
>;

type ITabsTriggerTextProps = React.ComponentPropsWithoutRef<
  typeof UITabs.TriggerText
>;

type ITabsTriggerIconProps = React.ComponentPropsWithoutRef<
  typeof UITabs.TriggerIcon
> & {
  as?: React.ElementType;
};

type ITabsIndicatorProps = React.ComponentPropsWithoutRef<
  typeof UITabs.Indicator
>;

/** Components */

const Tabs = React.forwardRef<React.ComponentRef<typeof UITabs>, ITabsProps>(
  ({ className, variant = 'filled', ...props }, ref) => {
    return (
      <UITabs
        ref={ref}
        {...props}
        className={tabsStyle({ class: className })}
        context={{ variant }}
      />
    );
  }
);

const TabsList = React.forwardRef<
  React.ComponentRef<typeof UITabs.List>,
  ITabsListProps
>(({ className, children, ...props }, ref) => {
  const context = React.useContext(TabsContext);

  const flatListRef = useRef<FlatList<React.ReactNode>>(null);
  const orientation = context?.orientation;
  const selectedKey = context?.selectedKey;
  const setScrollOffset = context?.setScrollOffset;
  const animatedScrollOffset = useSharedValue(0);

  // Keep FlatList data stable while scroll events update the tabs context.
  const { triggers, indicator } = useMemo(() => {
    const childArray = React.Children.toArray(children);
    const isIndicator = (child: React.ReactNode) =>
      React.isValidElement(child) && child.type === TabsIndicator;
    return {
      triggers: childArray.filter((child) => !isIndicator(child)),
      indicator: childArray.find(isIndicator),
    };
  }, [children]);

  /**
   * Auto scroll to selected tab
   */
  useEffect(() => {
    if (orientation !== 'horizontal' || !selectedKey) return;

    const selectedIndex = triggers.findIndex(
      (child) => getTabValue(child) === selectedKey
    );

    if (selectedIndex >= 0 && flatListRef.current) {
      const timer = setTimeout(() => {
        try {
          flatListRef.current?.scrollToIndex({
            index: selectedIndex,
            animated: true,
            viewPosition: 0.5,
          });
        } catch {}
      }, 100);

      return () => clearTimeout(timer);
    }
  }, [selectedKey, orientation, triggers]);

  /**
   * Native animated scroll handler (ONLY for iOS / Android)
   */
  const nativeScrollHandler = useAnimatedScrollHandler({
    onScroll: (event) => {
      'worklet';
      const x = event.contentOffset.x;
      animatedScrollOffset.set(x);
      if (setScrollOffset) runOnJS(setScrollOffset)(x);
    },
  });

  /**
   * Web scroll handler (JS thread)
   */
  const handleWebScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const x = e.nativeEvent.contentOffset.x;
    animatedScrollOffset.set(x);
    setScrollOffset?.(x);
  };

  if (!context) return null;

  /**
   * Horizontal tabs → FlatList
   */
  if (orientation === 'horizontal') {
    return (
      <View
        ref={context.listRef}
        className={tabsListStyle({ orientation, class: className })}
      >
        <TabsScrollContext.Provider value={animatedScrollOffset}>
          {indicator}
        </TabsScrollContext.Provider>

        <AnimatedFlatList
          ref={flatListRef}
          horizontal
          data={triggers}
          renderItem={({ item }) => <>{item}</>}
          keyExtractor={(item, index) => getTabValue(item) ?? `tab-${index}`}
          showsHorizontalScrollIndicator={false}
          scrollEventThrottle={16}
          style={{ zIndex: 100 }}
          onScroll={
            Platform.OS === 'web' ? handleWebScroll : nativeScrollHandler
          }
          onScrollToIndexFailed={(info) => {
            setTimeout(() => {
              try {
                flatListRef.current?.scrollToIndex({
                  index: info.index,
                  animated: false,
                  viewPosition: 0.5,
                });
              } catch {}
            }, 500);
          }}
          {...props}
        />
      </View>
    );
  }

  /**
   * Vertical tabs → default List
   */
  return (
    <UITabs.List
      ref={ref}
      {...props}
      className={tabsListStyle({ orientation, class: className })}
    >
      {children}
    </UITabs.List>
  );
});


const TabsTrigger = React.forwardRef<
  React.ComponentRef<typeof UITabs.Trigger>,
  ITabsTriggerProps
>(({ className, ...props }, ref) => {
  const { variant } = useStyleContext(SCOPE);

  return (
    <UITabs.Trigger
      ref={ref}
      {...props}
      className={tabsTriggerStyle({
        parentVariants: { variant  },
        class: className,
      })}
    />
  );
});

const TabsContent = React.forwardRef<
  React.ComponentRef<typeof UITabs.Content>,
  ITabsContentProps
>(({ className, ...props }, ref) => {
  return (
    <UITabs.Content
      ref={ref}
      {...props}
      className={tabsContentStyle({ class: className })}
    />
  );
});

const TabsContentWrapper = React.forwardRef<
  React.ComponentRef<typeof UITabs.ContentWrapper>,
  ITabsContentWrapperProps
>(({ className, targetHeight, ...props }, ref) => {
  const context = React.useContext(TabsContext);

  // Get the height of the selected content from the layouts Map
  const selectedLayout = context?.selectedKey
    ? context.contentLayouts.get(context.selectedKey)
    : null;
  const height = selectedLayout?.height || 0;

  // Use shared value for Reanimated with initial height
  const heightValue = useSharedValue(height);
  const isFirstRender = React.useRef(true);

  // Update shared value when height changes
  React.useEffect(() => {
    if (height > 0) {
      if (isFirstRender.current) {
        // Set initial height without animation
        heightValue.set(height);
        isFirstRender.current = false;
      } else {
        // Animate height changes
        heightValue.set(withSpring(height, { duration: 100 }));
      }
    }
  }, [height, heightValue]);

  // Animated style for height transitions
  const animatedStyle = useAnimatedStyle(() => {
    return {
      height: heightValue.get() > 0 ? heightValue.get() : 'auto',
    };
  }, [heightValue]);

  return (
    <UITabs.ContentWrapper
      ref={ref}
      style={animatedStyle}
      {...props}
      className={tabsContentWrapperStyle({ class: className })}
    />
  );
});

const TabsTriggerText = React.forwardRef<
  React.ComponentRef<typeof UITabs.TriggerText>,
  ITabsTriggerTextProps
>(({ className, ...props }, ref) => {
  

  return (
    <UITabs.TriggerText
      ref={ref}
      {...props}
      className={tabsTriggerTextStyle({
       
        class: className,
      })}
    />
  );
});

const TabsTriggerIcon = React.forwardRef<
  React.ComponentRef<typeof UITabs.TriggerIcon>,
  ITabsTriggerIconProps
>(({ className, ...props }, ref) => {
  const { variant } = useStyleContext(SCOPE);

  // Remove `dataSet` ONLY on web to avoid React DOM warning
  const safeProps =
    Platform.OS === 'web'
      ? (() => {
          const { dataSet, ...rest } = props;
          return rest;
        })()
      : props;

  return (
    <UITabs.TriggerIcon
      ref={ref}
      {...safeProps}
      className={tabsTriggerIconStyle({
        parentVariants: { variant },
        class: className,
      })}
    />
  );
});


const TabsIndicator = React.forwardRef<
  React.ComponentRef<typeof Animated.View>,
  ITabsIndicatorProps
>(({ className, ...props }, ref) => {
  const context = React.useContext(TabsContext);
  const animatedScrollOffset = React.useContext(TabsScrollContext);

  const { variant } = useStyleContext(SCOPE);

  if (!context) {
    return null;
  }

  const { selectedKey, orientation, triggerLayouts, scrollOffset } = context;

  return (
    <TabsAnimatedIndicator
      ref={ref}
      selectedKey={selectedKey}
      orientation={orientation}
      triggerLayouts={triggerLayouts}
      scrollOffset={scrollOffset}
      animatedScrollOffset={animatedScrollOffset}
      className={tabsIndicatorStyle({
        parentVariants: { variant },
        class: className,
      })}
      {...props}
    />
  );
});


Tabs.displayName = 'Tabs';
TabsList.displayName = 'TabsList';
TabsTrigger.displayName = 'TabsTrigger';
TabsContent.displayName = 'TabsContent';
TabsContentWrapper.displayName = 'TabsContentWrapper';
TabsTriggerText.displayName = 'TabsTriggerText';
TabsTriggerIcon.displayName = 'TabsTriggerIcon';
TabsIndicator.displayName = 'TabsIndicator'

export {
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
  TabsContentWrapper,
  TabsTriggerText,
  TabsTriggerIcon,
  TabsIndicator,
};
