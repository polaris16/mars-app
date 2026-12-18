import { DarkButton } from '@/components/ui/common/dark-button';
import { GlassScreen } from '@/components/ui/common/glass-surface';
import { Typography } from '@/constants/typography';
import { createStyles } from '@/hooks/use-theme';
import { markErrorScreenClosed } from '@/utils/redirect-to-error';
import { router } from 'expo-router';
import { useEffect } from 'react';
import { Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function ErrorScreen() {
  const styles = useStyles();

  useEffect(() => () => { markErrorScreenClosed(); }, []);

  return (
    <GlassScreen>
      <SafeAreaView style={styles.fill}>
        <View style={styles.body}>
          <Text accessibilityRole="header" dynamicTypeRamp="title1" style={styles.title}>暂时无法完成</Text>
          <Text dynamicTypeRamp="body" style={styles.message}>Sorry</Text>
          <DarkButton
            label="返回"
            onPress={() => {
              if (router.canGoBack()) router.back();
              else router.replace('/');
            }}
          />
        </View>
      </SafeAreaView>
    </GlassScreen>
  );
}

const useStyles = createStyles(palette => ({
  fill: { flex: 1 },
  body: { flex: 1, justifyContent: 'center', gap: 16, paddingHorizontal: 28, maxWidth: 420, alignSelf: 'center', width: '100%' },
  title: { ...Typography.title1, color: palette.foreground },
  message: { ...Typography.body, color: palette.mutedForeground },
}));
