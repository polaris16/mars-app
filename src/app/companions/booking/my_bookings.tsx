import { useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { FlatList, Text, View, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ContentSurface } from '@/components/ui/common/content-surface';
import { FloatingHeader, useFloatingListLayout } from '@/components/ui/common/floating-layout';
import { GlassScreen } from '@/components/ui/common/glass-surface';
import { ListLoadingFooter, ScreenLoading } from '@/components/ui/common/screen-loading';
import { Button, ButtonText } from '@/components/ui/gluestack/button';
import { Typography } from '@/constants/typography';
import { createStyles } from '@/hooks/use-theme';
import { fetchMyBenefitServiceOrders } from '@/services/benefits';
import { useAuth } from '@/store/AuthContext';
import type { BenefitServiceOrder, BenefitServiceOrdersResponse } from '@/types/benefits';

const contentMaxWidth = 680;

export default function MyBookingsScreen() {
  const styles = useStyles();
  const router = useRouter();
  const { user, token } = useAuth();
  const insets = useSafeAreaInsets();
  const { setHeaderHeight, contentPadding } = useFloatingListLayout({ hasDock: false });
  return (
    <GlassScreen>
      <View style={[styles.page, { maxWidth: contentMaxWidth + insets.left + insets.right }]}>
        <FloatingHeader
          onBack={() => router.canGoBack() ? router.back() : router.replace('/(tabs)/profile')}
          onHeightChange={setHeaderHeight}
        />
        {token ? <BookingList key={user?.id ?? 'session'} contentPadding={contentPadding} /> : (
          <View style={contentPadding}><Text style={styles.message}>登录后查看我的预约。</Text></View>
        )}
      </View>
    </GlassScreen>
  );
}

function BookingList({ contentPadding }: { contentPadding: ViewStyle }) {
  const styles = useStyles();
  const [data, setData] = useState<BenefitServiceOrdersResponse | null>(null);
  const [error, setError] = useState('');
  const [moreError, setMoreError] = useState('');
  const [loadingMore, setLoadingMore] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const busy = useRef(false);
  const mounted = useRef(false);

  useEffect(() => {
    let active = true;
    mounted.current = true;
    void fetchMyBenefitServiceOrders().then(response => {
      if (active) setData(response);
    }).catch(error => {
      if (active) setError(error instanceof Error ? error.message : '加载预约失败');
    });
    return () => { active = false; mounted.current = false; };
  }, [attempt]);

  const hasMore = !!data && data.items.length > 0 && data.page * data.page_size < data.total;
  const loadMore = useCallback(async () => {
    if (!data || !hasMore || busy.current) return;
    busy.current = true;
    setLoadingMore(true);
    setMoreError('');
    try {
      const next = await fetchMyBenefitServiceOrders(data.page + 1, data.page_size);
      if (!mounted.current) return;
      setData(current => {
        if (!current) return current;
        const seen = new Set(current.items.map(item => item.order_id));
        const added = next.items.filter(item => {
          if (seen.has(item.order_id)) return false;
          seen.add(item.order_id);
          return true;
        });
        return { ...next, items: [...current.items, ...added], total: next.items.length ? next.total : 0 };
      });
    } catch (error) {
      if (mounted.current) setMoreError(error instanceof Error ? error.message : '加载更多失败');
    } finally {
      busy.current = false;
      if (mounted.current) setLoadingMore(false);
    }
  }, [data, hasMore]);

  if (!data && !error) return <ScreenLoading label="正在加载预约" />;
  if (!data) return (
    <View style={contentPadding}>
      <View style={styles.message}>
        <Text accessibilityLiveRegion="polite" style={styles.error}>{error}</Text>
        <Button variant="link" onPress={() => { setError(''); setAttempt(value => value + 1); }}>
          <ButtonText>重新加载</ButtonText>
        </Button>
      </View>
    </View>
  );

  return (
    <FlatList
      style={styles.fill}
      data={data.items}
      keyExtractor={item => String(item.order_id)}
      renderItem={({ item }) => <OrderCard order={item} />}
      automaticallyAdjustContentInsets={false}
      contentInsetAdjustmentBehavior="never"
      contentContainerStyle={[styles.content, contentPadding]}
      showsVerticalScrollIndicator={false}
      onEndReached={hasMore && !moreError ? () => void loadMore() : undefined}
      onEndReachedThreshold={0.3}
      ListEmptyComponent={<Text style={styles.message}>暂无预约记录</Text>}
      ListFooterComponent={data.items.length ? (
        loadingMore ? <ListLoadingFooter label="正在加载更多预约" /> : hasMore ? (
          <View style={styles.footer}>
            {moreError ? <Text accessibilityLiveRegion="polite" style={styles.error}>{moreError}</Text> : null}
            <Button variant="link" onPress={() => void loadMore()}>
              <ButtonText>{moreError ? '重试加载更多' : '加载更多'}</ButtonText>
            </Button>
          </View>
        ) : <Text style={styles.end}>没有更多</Text>
      ) : undefined}
    />
  );
}

function OrderCard({ order }: { order: BenefitServiceOrder }) {
  const styles = useStyles();
  const start = formatOrderTime(order.scheduled_start_at);
  const end = formatOrderTime(order.scheduled_end_at);
  const status = order.status === 'cancelled' ? '已取消'
    : order.status === 'completed' ? '已完成'
      : order.booking_status === 'pending_confirmation' ? '等待确认'
        : order.booking_status === 'confirmed' ? '已确认'
          : order.status === 'reserved' ? '已预约' : order.booking_status || order.status;
  return (
    <ContentSurface style={styles.card}>
      <View style={styles.cardHeader}>
        <Text accessibilityRole="header" style={styles.heading}>{order.benefit_name}</Text>
        <Text style={styles.status}>{status}</Text>
      </View>
      <Text style={styles.body}>{order.enterprise_name}</Text>
      {(start || end) && <Text style={styles.body}>预约时间 · {start ?? '待确认'} 至 {end ?? '待确认'}</Text>}
      {order.booking ? <Text style={styles.body}>预约留言 · {order.booking}</Text> : null}
      {order.confirm_by && status === '等待确认' && <Text style={styles.caption}>确认截止 · {formatOrderTime(order.confirm_by)}</Text>}
      <Text style={styles.caption}>订单号 {order.order_id}</Text>
    </ContentSurface>
  );
}

function formatOrderTime(value: string | null) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat('zh-CN', {
    timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).format(date);
}

const useStyles = createStyles(palette => ({
  page: { flex: 1, width: '100%', alignSelf: 'center' },
  fill: { flex: 1 },
  content: { gap: 12 },
  card: { padding: 16, borderRadius: 22, gap: 8 },
  cardHeader: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  heading: { ...Typography.headline, color: palette.foreground, flexShrink: 1 },
  status: { ...Typography.footnoteEmphasized, color: palette.accent },
  body: { ...Typography.subhead, color: palette.subtleForeground },
  caption: { ...Typography.footnote, color: palette.mutedForeground },
  message: { ...Typography.subhead, color: palette.mutedForeground, padding: 16, textAlign: 'center' },
  error: { ...Typography.footnote, color: palette.destructive, textAlign: 'center' },
  footer: { alignItems: 'center', paddingVertical: 8, gap: 4 },
  end: { ...Typography.footnote, color: palette.mutedForeground, textAlign: 'center', paddingVertical: 16 },
}));
