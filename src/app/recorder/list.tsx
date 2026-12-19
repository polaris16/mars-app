import { ContentSurface } from '@/components/ui/common/content-surface';
import { ListLoadingFooter, ScreenLoading } from '@/components/ui/common/screen-loading';
import { GlassBackToolbar } from '@/components/ui/common/glass-back-toolbar';
import { GlassSurface } from '@/components/ui/common/glass-surface';
import { RecordingEmptyState } from '@/components/recorder/recording-empty-state';
import { DIMMED_OPACITY } from '@/constants/interaction';
import { Typography } from '@/constants/typography';
import { historyView, resolveHistorySessions, type HistoryPage } from '@/features/recorder/recording-history';
import { formatDuration, recordingHistoryParams } from '@/features/recorder/recording-model';
import { useRecordingQueue, useRecordingSnapshot } from '@/features/recorder/recording-sync';
import { createStyles, usePalette } from '@/hooks/use-theme';
import type { RecordingQueue } from '@/services/recording-queue';
import type { SavedRecording } from '@/services/recording-task';
import { getRecordingSessions } from '@/services/recordingService';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

const PAGE_SIZE = 10;
const HISTORY_TABS = ['年', '月', '全部'] as const;
type HistoryTab = (typeof HISTORY_TABS)[number];

function formatRecordingDate(value: string | null): string {
  if (!value) return '尚未录制';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString('zh-CN', {
    month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit',
  });
}

export default function RecordingListPage() {
  const queue = useRecordingQueue();
  if (!queue) return <ScreenLoading />;
  return <RecordingHistory key={queue.ownerId} queue={queue} />;
}

function RecordingHistory({ queue }: { queue: RecordingQueue }) {
  const snapshot = useRecordingSnapshot(queue);
  const { offline, needsLogin, ready, loadError } = snapshot;
  const styles = useStyles();
  const palette = usePalette();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const tabBottom = Math.max(insets.bottom, 12);
  const [tabHeight, setTabHeight] = useState(54);
  const [activeTab, setActiveTab] = useState<HistoryTab>('全部');
  const [floating, setFloating] = useState(false);
  const [cloud, setCloud] = useState<HistoryPage | null>(null);
  const [saved, setSaved] = useState<SavedRecording[]>([]);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const loadingRef = useRef(false);
  const requestIdRef = useRef(0);
  const canLoad = !offline && !needsLogin && (ready || loadError);
  const history = useMemo(() => historyView(snapshot, cloud, saved, loadFailed), [snapshot, cloud, saved, loadFailed]);

  const loadPage = useCallback(async (page = 1, keepPages = false) => {
    if (!canLoad || (page > 1 && loadingRef.current)) return;
    loadingRef.current = true;
    const requestId = ++requestIdRef.current;
    setLoadingMore(page > 1);
    setLoadFailed(false);
    try {
      const response = await getRecordingSessions(page, PAGE_SIZE);
      if (requestId !== requestIdRef.current) return;
      const items = await resolveHistorySessions(response, queue.getSnapshot().entries);
      if (requestId !== requestIdRef.current) return;
      setCloud(current => {
        if (!current || (page === 1 && !keepPages)) {
          return { sessions: items, page: response.page, total: response.total };
        }
        const sessions = new Map(current.sessions.map(session => [session.session_id, session]));
        for (const item of items) sessions.set(item.session_id, item);
        return { sessions: [...sessions.values()], page: Math.max(current.page, response.page), total: response.total };
      });
      const refreshed = new Map(items.map(item => [item.session_id, item]));
      setSaved(current => current.filter(entry => {
        const session = refreshed.get(entry.sessionId);
        return !session?.fragment_count || (session.assetIds && !session.assetIds.has(entry.assetId));
      }));
    } catch {
      if (requestId === requestIdRef.current) setLoadFailed(true);
    } finally {
      if (requestId === requestIdRef.current) {
        loadingRef.current = false;
        setLoadingMore(false);
      }
    }
  }, [canLoad, queue]);

  useFocusEffect(useCallback(() => {
    void loadPage();
    let refreshTimer: ReturnType<typeof setTimeout>;
    const unsubscribe = queue.onSaved(entry => {
      // 队列马上会删除已确认的本地任务。等新的云端汇总到达再移除这段的计数。
      setSaved(current => [...current, entry]);
      requestIdRef.current++;
      clearTimeout(refreshTimer);
      refreshTimer = setTimeout(() => void loadPage(1, true), 250);
    });
    return () => {
      unsubscribe();
      clearTimeout(refreshTimer);
      requestIdRef.current++;
      loadingRef.current = false;
    };
  }, [loadPage, queue]));

  function renderContent() {
    return (
      <>
        {loadError && (
          <Pressable style={styles.action} accessibilityRole="button" onPress={() => queue.wake()}>
            <Text dynamicTypeRamp="footnote" style={styles.actionLabel}>未能读取本地录音，点按重试</Text>
          </Pressable>
        )}
        {needsLogin ? (
          <Text dynamicTypeRamp="footnote" style={styles.recordingMeta}>请重新登录后查看云端录音。</Text>
        ) : offline ? (
          <Text dynamicTypeRamp="footnote" style={styles.recordingMeta}>当前离线，仅显示本机录音。</Text>
        ) : loadFailed && (
          <Pressable style={styles.action} accessibilityRole="button" onPress={() => void loadPage()}>
            <Text dynamicTypeRamp="footnote" style={styles.actionLabel}>未能加载云端记录，点按重试</Text>
          </Pressable>
        )}
        {!history ? (
          <ScreenLoading label="正在加载录音" />
        ) : history.rows.length === 0 && canLoad && !loadFailed && !loadError && (
          <View style={styles.emptyContent}>
            <RecordingEmptyState icon="document-text-outline" />
          </View>
        )}
        {history?.rows.map(recording => (
          <Pressable
            key={recording.key}
            accessibilityRole="button"
            accessibilityLabel={`打开录音：${recording.title}`}
            onPress={() => router.push({
              pathname: '/recorder',
              params: recordingHistoryParams(recording),
            })}
            style={({ pressed }) => [styles.recordingItem, pressed && styles.pressed]}
          >
            <ContentSurface style={styles.recordingCard}>
              <View style={styles.recordingRow}>
                <View style={styles.fill}>
                  <View style={styles.titleRow}>
                    <Text dynamicTypeRamp="headline" style={styles.recordingTitle}>{recording.title}</Text>
                    <View style={styles.fragmentBadge}>
                      <Text dynamicTypeRamp="caption1" style={styles.mutedCaption}>{recording.count} 段</Text>
                    </View>
                  </View>
                  <Text dynamicTypeRamp="footnote" style={styles.recordingMeta}>
                    {formatRecordingDate(recording.recordedAt)} · {formatDuration(recording.duration)}
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={20} color={palette.mutedForeground} style={styles.chevron} />
              </View>
            </ContentSurface>
          </Pressable>
        ))}
        {loadingMore && canLoad ? <ListLoadingFooter /> : null}
        {history && history.rows.length > 0 && !history.hasMore && canLoad && !loadFailed && (
          <Text dynamicTypeRamp="caption1" style={styles.footerEnd}>没有更多数据了</Text>
        )}
      </>
    );
  }

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'left', 'right']}>
      <ScrollView
        key={activeTab}
        style={styles.fill}
        contentContainerStyle={[styles.listContent, { paddingBottom: tabBottom + tabHeight + 16 }]}
        stickyHeaderIndices={[0]}
        scrollEnabled={activeTab === '全部'}
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={16}
        onScroll={({ nativeEvent: { layoutMeasurement, contentOffset, contentSize } }) => {
          const scrolled = contentOffset.y > 0;
          if (scrolled !== floating) setFloating(scrolled);
          if (cloud && history?.hasMore && !loadFailed && layoutMeasurement.height + contentOffset.y >= contentSize.height - 80) {
            void loadPage(cloud.page + 1);
          }
        }}
      >
        <View>
          <View style={styles.header}>
            <GlassBackToolbar onBack={() => router.back()} />
            {activeTab === '全部' && history && history.rows.length > 0 && (
              <View style={styles.listHeader}>
                {floating && <GlassSurface pointerEvents="none" fallbackColor={`${palette.surface}F0`} style={styles.headerGlass} />}
                <Text dynamicTypeRamp="caption1" style={styles.mutedCaption}>共 {history.total} 条</Text>
                <View style={styles.sort}>
                  <Text dynamicTypeRamp="subheadline" style={styles.sortLabel}>按时间</Text>
                  <Ionicons name="swap-vertical" size={16} color={palette.foreground} />
                </View>
              </View>
            )}
          </View>
        </View>
        {activeTab === '全部' && renderContent()}
      </ScrollView>

      <View
        pointerEvents="box-none"
        onLayout={event => setTabHeight(event.nativeEvent.layout.height)}
        style={[styles.tabDock, { bottom: tabBottom }]}
      >
        <GlassSurface accessibilityRole="tablist" accessibilityLabel="录音时间范围" style={styles.tabs}>
          {HISTORY_TABS.map(tab => {
            const selected = activeTab === tab;
            return (
              <Pressable
                key={tab}
                accessibilityRole="tab"
                accessibilityState={{ selected }}
                onPress={() => {
                  if (selected) return;
                  setFloating(false);
                  setActiveTab(tab);
                }}
                style={({ pressed }) => [styles.tab, selected && styles.selectedTab, pressed && styles.pressed]}
              >
                <Text dynamicTypeRamp="subheadline" style={[styles.tabLabel, selected && styles.selectedTabLabel]}>
                  {tab}
                </Text>
              </Pressable>
            );
          })}
        </GlassSurface>
      </View>
    </SafeAreaView>
  );
}

const useStyles = createStyles(palette => ({
  screen: { flex: 1, backgroundColor: palette.screen },
  fill: { flex: 1 },
  header: { minHeight: 64, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingVertical: 8, marginBottom: 10 },
  headerGlass: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0 },
  emptyContent: { flexGrow: 1 },
  listContent: { flexGrow: 1, paddingHorizontal: 16 },
  action: { minHeight: 44, justifyContent: 'center' },
  actionLabel: { ...Typography.footnoteEmphasized, color: palette.selection },
  listHeader: { flexShrink: 1, minHeight: 48, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', alignContent: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 8 },
  mutedCaption: { ...Typography.caption1, color: palette.mutedForeground },
  sort: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  sortLabel: { ...Typography.subhead, color: palette.foreground },
  recordingItem: { marginBottom: 12 },
  pressed: { opacity: DIMMED_OPACITY },
  recordingCard: { padding: 20, borderRadius: 24 },
  recordingRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  titleRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  recordingTitle: { ...Typography.headline, flexShrink: 1, color: palette.foreground },
  fragmentBadge: { borderRadius: 4, backgroundColor: palette.muted, paddingHorizontal: 6, paddingVertical: 3 },
  recordingMeta: { ...Typography.footnote, marginTop: 6, color: palette.mutedForeground },
  chevron: { width: 20, height: 20, textAlign: 'center', textAlignVertical: 'center' },
  footerEnd: { ...Typography.caption1, paddingVertical: 16, textAlign: 'center', color: palette.mutedForeground },
  tabDock: { position: 'absolute', left: 16, right: 16, alignItems: 'center' },
  tabs: { width: '100%', maxWidth: 280, flexDirection: 'row', padding: 4, borderRadius: 9999 },
  tab: { flex: 1, minHeight: 44, paddingVertical: 8, alignItems: 'center', justifyContent: 'center', borderRadius: 9999 },
  selectedTab: { backgroundColor: palette.primary },
  tabLabel: { ...Typography.subheadEmphasized, textAlign: 'center', color: palette.subtleForeground },
  selectedTabLabel: { color: palette.primaryForeground },
}));
