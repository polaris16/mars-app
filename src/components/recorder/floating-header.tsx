import { GlassBackToolbar } from '@/components/ui/common/glass-back-toolbar';
import { createStyles } from '@/hooks/use-theme';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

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
}));
