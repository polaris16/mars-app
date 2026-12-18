import { useLocalSearchParams, useRouter } from 'expo-router';
import { FlatList, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BenefitItemCard } from '@/components/benefits/benefit-item-card';
import { GlassBackToolbar } from '@/components/ui/common/glass-back-toolbar';
import { ScreenLoading } from '@/components/ui/common/screen-loading';
import { GlassScreen } from '@/components/ui/common/glass-surface';
import { Typography } from '@/constants/typography';
import { createStyles } from '@/hooks/use-theme';
import { useBenefits } from '@/store/benefits';

export default function EnterpriseBenefitsScreen() {
  const styles = useStyles();
  const router = useRouter();
  const { code } = useLocalSearchParams<{ code: string }>();
  const { groups, loading, authenticated } = useBenefits();
  const group = groups.find(item => item.enterprise.code === code);
  const emptyMessage = group ? '暂无会员权益' : (authenticated ? '未找到该企业的权益' : '登录后查看您的会员权益');

  return (
    <GlassScreen>
      <SafeAreaView style={styles.fill}>
        <View style={styles.container}>
          <View style={styles.header}>
            <GlassBackToolbar onBack={() => router.canGoBack() ? router.back() : router.replace('/benefits')} />
          </View>
          {loading ? <ScreenLoading label="正在加载权益" /> : (
            <FlatList
              data={group?.items ?? []}
              keyExtractor={item => item.id}
              renderItem={({ item }) => <BenefitItemCard {...item} />}
              contentContainerStyle={styles.content}
              showsVerticalScrollIndicator={false}
              ListEmptyComponent={<Text dynamicTypeRamp="footnote" style={styles.empty}>{emptyMessage}</Text>}
            />
          )}
        </View>
      </SafeAreaView>
    </GlassScreen>
  );
}

const useStyles = createStyles(palette => ({
  fill: { flex: 1 },
  container: { flex: 1, alignSelf: 'center', width: '100%', maxWidth: 680 },
  header: { minHeight: 64, paddingHorizontal: 16, paddingVertical: 8, flexDirection: 'row', alignItems: 'center' },
  content: { paddingHorizontal: 16, paddingTop: 16, paddingBottom: 32, gap: 12 },
  empty: { ...Typography.footnote, color: palette.mutedForeground },
}));
