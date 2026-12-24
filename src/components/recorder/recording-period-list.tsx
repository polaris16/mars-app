import { ChevronRight, FileText } from 'lucide-react-native';
import { Pressable, ScrollView, Text, View, type ViewStyle } from 'react-native';

import { RecordingEmptyState } from '@/components/recorder/recording-empty-state';
import { ContentSurface } from '@/components/ui/common/content-surface';
import { ListLoadingFooter, ScreenLoading } from '@/components/ui/common/screen-loading';
import { Button, ButtonText } from '@/components/ui/gluestack/button';
import { DIMMED_OPACITY } from '@/constants/interaction';
import { Typography } from '@/constants/typography';
import { useRecordingPeriodGroups } from '@/features/recorder/use-recording-period-groups';
import { createStyles, usePalette } from '@/hooks/use-theme';
import type { RecordingQueue } from '@/services/recording-queue';
import type { RecordingGroupBy, RecordingPeriod } from '@/types/recording';

type Props = {
  queue: RecordingQueue;
  groupBy: RecordingGroupBy;
  contentPadding: ViewStyle;
  onScroll: (floating: boolean) => void;
  onSelect: (period: RecordingPeriod) => void;
};

export function RecordingPeriodList({ queue, groupBy, contentPadding, onScroll, onSelect }: Props) {
  const { data, failed, offline, needsLogin, loadingMore, loadMore, reload } =
    useRecordingPeriodGroups(queue, groupBy);
  const styles = useStyles();
  const palette = usePalette();

  return (
    <ScrollView
      style={styles.fill}
      contentContainerStyle={[styles.content, contentPadding]}
      automaticallyAdjustContentInsets={false}
      contentInsetAdjustmentBehavior="never"
      showsVerticalScrollIndicator={false}
      scrollEventThrottle={16}
      onScroll={({ nativeEvent: { layoutMeasurement, contentOffset, contentSize } }) => {
        onScroll(contentOffset.y > 0);
        if (layoutMeasurement.height + contentOffset.y >= contentSize.height - 80) loadMore();
      }}
    >
      <Text accessibilityRole="header" dynamicTypeRamp="headline" style={styles.heading}>
        {groupBy === 'year' ? '按年查看' : '按月查看'}
      </Text>
      {needsLogin || offline ? (
        <Text dynamicTypeRamp="footnote" style={styles.meta}>
          {needsLogin ? '请重新登录后查看云端录音。' : '当前离线，连接网络后可查看云端分组。'}
        </Text>
      ) : failed ? (
        <Button variant="link" size="sm" style={styles.action} onPress={reload}>
          <ButtonText style={styles.actionLabel}>未能加载录音分组，点按重试</ButtonText>
        </Button>
      ) : !data ? <ScreenLoading label="正在加载录音分组" /> : null}
      {!offline && !needsLogin && data?.items.length === 0 && !failed && (
        <View style={styles.fill}><RecordingEmptyState icon={FileText} /></View>
      )}
      {!offline && !needsLogin && data?.items.map(item => {
        const label = item.month == null ? `${item.year} 年` : `${item.year} 年 ${item.month} 月`;
        return (
          <Pressable
            key={`${item.year}-${item.month ?? 'year'}`}
            accessibilityRole="button"
            accessibilityLabel={`${label}，${item.session_count} 条录音`}
            onPress={() => onSelect({ year: item.year, ...(item.month != null && { month: item.month }) })}
            style={({ pressed }) => pressed && styles.pressed}
          >
            <ContentSurface style={styles.card}>
              <View style={styles.labels}>
                <Text dynamicTypeRamp="headline" style={styles.title}>{label}</Text>
                <Text dynamicTypeRamp="footnote" style={styles.meta}>{item.session_count} 条录音</Text>
              </View>
              <ChevronRight size={18} color={palette.mutedForeground} accessible={false} />
            </ContentSurface>
          </Pressable>
        );
      })}
      {loadingMore && <ListLoadingFooter />}
    </ScrollView>
  );
}

const useStyles = createStyles(palette => ({
  fill: { flex: 1 },
  content: { flexGrow: 1 },
  heading: { ...Typography.headline, color: palette.foreground, marginBottom: 16 },
  card: { padding: 18, borderRadius: 22, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 12 },
  labels: { flex: 1, gap: 4 },
  title: { ...Typography.headline, color: palette.foreground },
  meta: { ...Typography.footnote, color: palette.mutedForeground },
  pressed: { opacity: DIMMED_OPACITY },
  action: { alignSelf: 'flex-start' },
  actionLabel: { color: palette.selection },
}));
