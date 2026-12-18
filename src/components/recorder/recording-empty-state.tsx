import { createStyles, usePalette } from '@/hooks/use-theme';
import { Typography } from '@/constants/typography';
import { Ionicons } from '@expo/vector-icons';
import { Text, View } from 'react-native';

export function RecordingEmptyState({ icon, description }: {
  icon: 'mic-outline' | 'document-text-outline';
  description?: string;
}) {
  const styles = useStyles();
  const palette = usePalette();
  return (
    <View style={styles.container}>
      <Ionicons name={icon} size={34} color={palette.mutedForeground} accessible={false} importantForAccessibility="no" />
      <Text accessibilityRole="header" dynamicTypeRamp="headline" style={styles.title}>暂无记录</Text>
      {description ? <Text dynamicTypeRamp="subheadline" style={styles.description}>{description}</Text> : null}
    </View>
  );
}

const useStyles = createStyles(palette => ({
  container: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24, paddingTop: 24, paddingBottom: 64 },
  title: { ...Typography.headline, color: palette.foreground, textAlign: 'center', marginTop: 12 },
  description: { ...Typography.subhead, color: palette.mutedForeground, textAlign: 'center', marginTop: 4 },
}));
