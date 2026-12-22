import { useState, type ReactNode } from 'react';
import { View, type LayoutChangeEvent } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { GlassBackToolbar } from '@/components/ui/common/glass-back-toolbar';
import { createStyles } from '@/hooks/use-theme';

/** 浮动顶部栏的默认最小高度，供列表顶部留白在首次测量前对齐使用。 */
export const FLOATING_HEADER_MIN_HEIGHT = 64;

/** 悬浮在滚动内容之上的透明顶部栏，左右按钮保持玻璃材质，中间区域透传滚动与点击。 */
export function FloatingHeader({
  onBack,
  right,
  onHeightChange,
}: {
  onBack: () => void;
  right?: ReactNode;
  onHeightChange?: (height: number) => void;
}) {
  const styles = useStyles();
  const insets = useSafeAreaInsets();

  return (
    <View
      pointerEvents="box-none"
      onLayout={onHeightChange ? event => onHeightChange(event.nativeEvent.layout.height) : undefined}
      style={[
        styles.header,
        { top: insets.top, left: insets.left, right: insets.right },
      ]}
    >
      <GlassBackToolbar onBack={onBack} />
      {right}
    </View>
  );
}

/** 只给滚动内容留出上下控件的实测高度，让列表视口延伸到屏幕边缘。 */
export function useFloatingListLayout({ contentGutter = 16, hasDock = true } = {}) {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const [headerHeight, setHeaderHeight] = useState(FLOATING_HEADER_MIN_HEIGHT);
  const [dockHeight, setDockHeight] = useState(54);
  const bottom = Math.max(insets.bottom, 12);

  return {
    setHeaderHeight,
    contentPadding: {
      paddingTop: insets.top + headerHeight + 4,
      paddingBottom: (hasDock ? bottom + dockHeight : insets.bottom) + 16,
      paddingLeft: insets.left + contentGutter,
      paddingRight: insets.right + contentGutter,
    },
    dockProps: {
      pointerEvents: 'box-none' as const,
      onLayout: (event: LayoutChangeEvent) => setDockHeight(event.nativeEvent.layout.height),
      style: [styles.dock, { bottom, left: 16 + insets.left, right: 16 + insets.right }],
    },
  };
}

const useStyles = createStyles(() => ({
  header: {
    position: 'absolute',
    zIndex: 10,
    minHeight: FLOATING_HEADER_MIN_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  dock: { position: 'absolute', alignItems: 'center' },
}));
