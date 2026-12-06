import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text } from 'react-native';

import { GlassToolbar } from '@/components/glass-surface';
import { Palette } from '@/constants/colors';
import { Typography } from '@/constants/typography';

type GlassBackToolbarProps = {
  /** Omit when the page shows its own large title below the navigation bar. */
  title?: string;
  onBack: () => void;
};

export function GlassBackToolbar({ title, onBack }: GlassBackToolbarProps) {
  return (
    <GlassToolbar accessibilityLabel={title ? `${title}页导航` : '页面导航'} style={styles.toolbar}>
      <Pressable
        onPress={onBack}
        accessibilityRole="button"
        accessibilityLabel="返回"
        style={({ pressed }) => [styles.backButton, pressed && styles.backButtonPressed]}
      >
        <Ionicons name="chevron-back" size={23} color={Palette.foreground} />
      </Pressable>
      {title ? (
        <Text accessibilityRole="header" dynamicTypeRamp="headline" style={styles.title}>
          {title}
        </Text>
      ) : null}
    </GlassToolbar>
  );
}

const styles = StyleSheet.create({
  toolbar: { minWidth: 0, flexShrink: 1 },
  backButton: { width: 44, height: 44, flexShrink: 0, alignItems: 'center', justifyContent: 'center', borderRadius: 22 },
  backButtonPressed: { backgroundColor: 'rgba(23, 23, 23, 0.1)' },
  title: { ...Typography.headline, marginStart: 4, marginEnd: 12, flexShrink: 1, color: Palette.foreground },
});
