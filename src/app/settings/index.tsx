import { GlassBackToolbar } from '@/components/ui/common/glass-back-toolbar';
import { GlassScreen } from '@/components/ui/common/glass-surface';
import { createStyles } from '@/hooks/use-theme';
import { Typography } from '@/constants/typography';

import { router } from 'expo-router';
import { ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function SettingsScreen() {
  const styles = useStyles();
  return (
    <GlassScreen>
      <SafeAreaView edges={['top', 'left', 'right']} style={styles.fill}>
        <View style={styles.header}>
          <GlassBackToolbar title="" onBack={() => router.back()} />
        </View>
        <ScrollView contentContainerStyle={styles.content}>
          <Text dynamicTypeRamp="subheadline" style={styles.placeholder}>设置选项即将开放</Text>
        </ScrollView>
      </SafeAreaView>
    </GlassScreen>
  );
}

const useStyles = createStyles(palette => ({
  fill: { flex: 1, backgroundColor: palette.screen },
  header: { minHeight: 64, justifyContent: 'center', paddingHorizontal: 16, paddingVertical: 8 },
  content: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  placeholder: { ...Typography.subhead, color: palette.mutedForeground },
}));
