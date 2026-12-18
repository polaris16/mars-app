import { ContentSurface } from '@/components/ui/common/content-surface';
import { GlassScreen } from '@/components/ui/common/glass-surface';
import { createStyles, usePalette } from '@/hooks/use-theme';
import { Typography } from '@/constants/typography';
import { Ionicons } from '@expo/vector-icons';
import type { ComponentProps } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

export function GlassEmptyTab({ title, subtitle, icon, message }: {
  title: string;
  subtitle: string;
  icon: ComponentProps<typeof Ionicons>['name'];
  message: string;
}) {
  const styles = useStyles();
  const palette = usePalette();
  const insets = useSafeAreaInsets();
  return <GlassScreen><SafeAreaView style={styles.fill} edges={['top', 'left', 'right']}>
    <ScrollView contentContainerStyle={[styles.content, { paddingBottom: 110 + insets.bottom }]}>
      <Text accessibilityRole="header" dynamicTypeRamp="largeTitle" style={styles.title}>{title}</Text>
      <Text dynamicTypeRamp="subheadline" style={styles.subtitle}>{subtitle}</Text>
      <ContentSurface style={styles.empty}>
        <View accessible={false} accessibilityElementsHidden style={styles.icon}><Ionicons name={icon} size={34} color={palette.foreground} /></View>
        <Text dynamicTypeRamp="body" style={styles.message}>{message}</Text>
      </ContentSurface>
    </ScrollView>
  </SafeAreaView></GlassScreen>;
}

const useStyles = createStyles(palette => ({
  fill: { flex: 1 },
  content: { paddingHorizontal: 20, paddingTop: 16, width: '100%', maxWidth: 640, alignSelf: 'center' },
  title: { ...Typography.largeTitle, color: palette.foreground },
  subtitle: { ...Typography.subhead, color: palette.mutedForeground, marginTop: 6, marginBottom: 28 },
  empty: { alignItems: 'center', justifyContent: 'center', minHeight: 300, padding: 28, gap: 24, borderRadius: 28 },
  icon: { width: 80, height: 80, borderRadius: 28, alignItems: 'center', justifyContent: 'center', backgroundColor: palette.muted },
  message: { ...Typography.body, color: palette.mutedForeground, textAlign: 'center' },
}));
