import { useLocalSearchParams, useRouter } from 'expo-router';
import { FlatList, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BenefitItemCard } from '@/components/benefits/benefit-item-card';
import { FloatingHeader, useFloatingListLayout } from '@/components/ui/common/floating-layout';
import { GlassScreen } from '@/components/ui/common/glass-surface';
import { ScreenLoading } from '@/components/ui/common/screen-loading';
import { Typography } from '@/constants/typography';
import { createStyles } from '@/hooks/use-theme';
import { useBenefits } from '@/store/benefits';

const contentMaxWidth = 680;

export default function EnterpriseBenefitsScreen() {
  const styles = useStyles();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { setHeaderHeight, contentPadding } = useFloatingListLayout({ hasDock: false });
  const { code } = useLocalSearchParams<{ code: string }>();
  const { groups, loading, authenticated } = useBenefits();
  const group = groups.find(item => item.enterprise.code === code);
  const emptyMessage = group ? '暂无会员权益' : (authenticated ? '未找到该企业的权益' : '登录后查看您的会员权益');

  return (
    <GlassScreen>
      <View style={[styles.container, { maxWidth: contentMaxWidth + insets.left + insets.right }]}>
        <FloatingHeader
          onBack={() => router.canGoBack() ? router.back() : router.replace('/benefits')}
          onHeightChange={setHeaderHeight}
        />
        {loading ? <ScreenLoading label="正在加载权益" /> : (
          <FlatList
            style={styles.fill}
            data={group?.items ?? []}
            keyExtractor={item => item.id}
            renderItem={({ item }) => <BenefitItemCard {...item} />}
            automaticallyAdjustContentInsets={false}
            contentInsetAdjustmentBehavior="never"
            contentContainerStyle={[styles.content, contentPadding]}
            showsVerticalScrollIndicator={false}
            ListEmptyComponent={<Text dynamicTypeRamp="footnote" style={styles.empty}>{emptyMessage}</Text>}
          />
        )}
      </View>
    </GlassScreen>
  );
}

const useStyles = createStyles(palette => ({
  fill: { flex: 1 },
  container: { flex: 1, alignSelf: 'center', width: '100%' },
  content: { gap: 12 },
  empty: { ...Typography.footnote, color: palette.mutedForeground },
}));
