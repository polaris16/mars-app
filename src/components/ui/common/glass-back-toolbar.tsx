import { ChevronLeft } from 'lucide-react-native';
import { Pressable, Text } from 'react-native';

import { GlassToolbar } from '@/components/ui/common/glass-surface';
import { createStyles, usePalette } from '@/hooks/use-theme';
import { Typography } from '@/constants/typography';

type GlassBackToolbarProps = {
  /** Omit when the page shows its own large title below the navigation bar. */
  title?: string;
  onBack: () => void;
};

export function GlassBackToolbar({ title, onBack }: GlassBackToolbarProps) {
  const styles = useStyles();
  const palette = usePalette();
  return (
    <GlassToolbar accessibilityLabel={title ? `${title}页导航` : '页面导航'} style={styles.toolbar}>
      <Pressable
        onPress={onBack}
        accessibilityRole="button"
        accessibilityLabel="返回"
        style={({ pressed }) => [styles.backButton, pressed && styles.backButtonPressed]}
      >
        <ChevronLeft size={23} color={palette.foreground} strokeWidth={2} accessible={false} />
      </Pressable>
      {title ? (
        <Text accessibilityRole="header" dynamicTypeRamp="headline" style={styles.title}>
          {title}
        </Text>
      ) : null}
    </GlassToolbar>
  );
}

const useStyles = createStyles(palette => ({
  toolbar: { minWidth: 0, flexShrink: 1 },
  backButton: { width: 44, height: 44, flexShrink: 0, alignItems: 'center', justifyContent: 'center', borderRadius: 22 },
  backButtonPressed: { backgroundColor: palette.pressedOverlay },
  title: { ...Typography.headline, marginStart: 4, marginEnd: 12, flexShrink: 1, color: palette.foreground },
}));
