import { ContentSurface } from '@/components/ui/common/content-surface';
import { ListLoadingFooter, ScreenLoading } from '@/components/ui/common/screen-loading';
import { GlassSurface } from '@/components/ui/common/glass-surface';
import { Button, ButtonText } from '@/components/ui/gluestack/button';
import { FLOATING_HEADER_MIN_HEIGHT, FloatingHeader } from '@/components/recorder/floating-header';
import { RecordingEmptyState } from '@/components/recorder/recording-empty-state';
import { DIMMED_OPACITY } from '@/constants/interaction';
import { Typography } from '@/constants/typography';
import { historyView, resolveHistorySessions, type HistoryPage } from '@/features/recorder/recording-history';
import { formatDuration, recordingHistoryParams, type RecordingHistoryRow } from '@/features/recorder/recording-model';
import { useRecordingQueue, useRecordingSnapshot } from '@/features/recorder/recording-sync';
import { createStyles, usePalette } from '@/hooks/use-theme';
import type { RecordingQueue } from '@/services/recording-queue';
import type { SavedRecording } from '@/services/recording-task';
import { getRecordingSessions } from '@/services/recordingService';
import { getCachedTopicTag, getCachedTopicTags, resolveTopicTags, type HomeTopicTag } from '@/services/topicService';
import { ChevronRight, FileText } from 'lucide-react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const PAGE_SIZE = 10;
const HISTORY_TABS = ['年', '月', '全部'] as const;
type HistoryTab = (typeof HISTORY_TABS)[number];
type RecordingTagKind = HomeTopicTag | 'free';

const RECORDING_TAG_LABELS: Record<RecordingTagKind, string> = {
  family: '家人点题',
  inspiration: '灵感话题',
  free: '说两句',
};

const MINI_WAVE_PATTERNS = [
  [6, 12, 15, 9, 13, 8, 5],
  [5, 10, 8, 14, 11, 13, 6],
  [7, 13, 10, 15, 8, 11, 5],
  [6, 9, 14, 11, 15, 7, 5],
] as const;

function wavePatternFor(row: RecordingHistoryRow): readonly number[] {
  let hash = Math.floor(row.duration / 1000);
  for (let i = 0; i < row.key.length; i++) {
    hash = (hash * 31 + row.key.charCodeAt(i)) | 0;
  }
  return MINI_WAVE_PATTERNS[Math.abs(hash) % MINI_WAVE_PATTERNS.length];
}

function recordingSectionLabel(value: string | null): string {
  if (!value) return '尚未录制';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '其他';
  const now = new Date();
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  if (date.toDateString() === now.toDateString()) return '今天';
  if (date.toDateString() === yesterday.toDateString()) return '昨天';
  if (date.getFullYear() === now.getFullYear()) return `${date.getMonth() + 1} 月`;
  return `${date.getFullYear()} 年 ${date.getMonth() + 1} 月`;
}

function formatCardTime(value: string | null): string {
  if (!value) return '尚未录制';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  const now = new Date();
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  const time = date.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
  if (date.toDateString() === now.toDateString() || date.toDateString() === yesterday.toDateString()) {
    return time;
  }
  const day = date.toLocaleDateString(
    'zh-CN',
    date.getFullYear() === now.getFullYear()
      ? { month: 'numeric', day: 'numeric' }
      : { year: 'numeric', month: 'numeric', day: 'numeric' },
  );
  return `${day} ${time}`;
}

interface HistorySection {
  label: string;
  items: RecordingHistoryRow[];
}

function groupHistoryRows(rows: RecordingHistoryRow[]): HistorySection[] {
  const sections: HistorySection[] = [];
  for (const row of rows) {
    const label = recordingSectionLabel(row.recordedAt);
    const current = sections.at(-1);
    if (current && current.label === label) {
      current.items.push(row);
    } else {
      sections.push({ label, items: [row] });
    }
  }
  return sections;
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
  const [headerHeight, setHeaderHeight] = useState(FLOATING_HEADER_MIN_HEIGHT);
  const [tabHeight, setTabHeight] = useState(54);
  const [activeTab, setActiveTab] = useState<HistoryTab>('全部');
  const [floating, setFloating] = useState(false);
  const [cloud, setCloud] = useState<HistoryPage | null>(null);
  const [saved, setSaved] = useState<SavedRecording[]>([]);
  const [topicTags, setTopicTags] = useState<ReadonlyMap<number, HomeTopicTag>>(() => getCachedTopicTags());
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const loadingRef = useRef(false);
  const requestIdRef = useRef(0);
  const canLoad = !offline && !needsLogin && (ready || loadError);
  const history = useMemo(() => historyView(snapshot, cloud, saved, loadFailed), [snapshot, cloud, saved, loadFailed]);
  const sections = useMemo(() => (history ? groupHistoryRows(history.rows) : []), [history]);

  const loadPage = useCallback(async (page = 1, keepPages = false) => {
    if (!canLoad || (page > 1 && loadingRef.current)) return;
    loadingRef.current = true;
    const requestId = ++requestIdRef.current;
    setLoadingMore(page > 1);
    setLoadFailed(false);
    try {
      const response = await getRecordingSessions(page, PAGE_SIZE);
      if (requestId !== requestIdRef.current) return;
      const pendingEntries = queue.getSnapshot().entries;
      const [items, resolvedTags] = await Promise.all([
        resolveHistorySessions(response, pendingEntries),
        resolveTopicTags(
          [...response.items.map(item => item.topic_id), ...pendingEntries.map(entry => entry.topicId)],
          queue.ownerId,
        ),
      ]);
      if (requestId !== requestIdRef.current) return;
      setTopicTags(resolvedTags);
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
    setTopicTags(getCachedTopicTags());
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
          <Button variant="link" size="sm" style={styles.action} onPress={() => queue.wake()}>
            <ButtonText style={styles.actionLabel}>未能读取本地录音，点按重试</ButtonText>
          </Button>
        )}
        {needsLogin ? (
          <Text dynamicTypeRamp="footnote" style={styles.recordingMeta}>请重新登录后查看云端录音。</Text>
        ) : offline ? (
          <Text dynamicTypeRamp="footnote" style={styles.recordingMeta}>当前离线，仅显示本机录音。</Text>
        ) : loadFailed && (
          <Button variant="link" size="sm" style={styles.action} onPress={() => void loadPage()}>
            <ButtonText style={styles.actionLabel}>未能加载云端记录，点按重试</ButtonText>
          </Button>
        )}
        {!history ? (
          <ScreenLoading label="正在加载录音" />
        ) : history.rows.length === 0 && canLoad && !loadFailed && !loadError && (
          <View style={styles.emptyContent}>
            <RecordingEmptyState icon={FileText} />
          </View>
        )}
        {sections.map((section, sectionIndex) => (
          <View key={`${section.label}-${sectionIndex}`} style={sectionIndex > 0 && styles.sectionBlock}>
            <Text accessibilityRole="header" dynamicTypeRamp="footnote" style={styles.sectionLabel}>
              {section.label}
            </Text>
            {section.items.map(recording => {
              const resolvedTag = recording.topicId != null
                ? (topicTags.get(recording.topicId) ?? getCachedTopicTag(recording.topicId))
                : undefined;
              const tagKind: RecordingTagKind = resolvedTag ?? 'free';
              const categoryLabel = RECORDING_TAG_LABELS[tagKind];
              const pillStyle = tagKind === 'family'
                ? styles.familyPill
                : tagKind === 'inspiration'
                  ? styles.inspirationPill
                  : styles.freePill;
              const labelStyle = tagKind === 'family'
                ? styles.familyLabel
                : tagKind === 'inspiration'
                  ? styles.inspirationLabel
                  : styles.freeLabel;
              const waveBarStyle = tagKind === 'family'
                ? styles.familyWaveBar
                : tagKind === 'inspiration'
                  ? styles.inspirationWaveBar
                  : styles.freeWaveBar;
              const durationText = formatDuration(recording.duration);
              const metaText = [
                formatCardTime(recording.recordedAt),
                `${recording.count} 段`,
                ...(recording.attachmentCount ? [`${recording.attachmentCount} 张图片`] : []),
              ].join(' · ');
              const waveHeights = wavePatternFor(recording);
              return (
                <Pressable
                  key={recording.key}
                  accessibilityRole="button"
                  accessibilityLabel={[
                    categoryLabel,
                    recording.title,
                    `${recording.count} 段`,
                    `时长 ${durationText}`,
                    ...(recording.attachmentCount ? [`${recording.attachmentCount} 张图片`] : []),
                  ].join('，')}
                  onPress={() => router.push({
                    pathname: '/recorder',
                    params: recordingHistoryParams(recording),
                  })}
                  style={({ pressed }) => [styles.recordingItem, pressed && styles.pressed]}
                >
                  <ContentSurface style={styles.recordingCard}>
                    <View style={styles.cardHeader}>
                      <View style={[styles.kindPill, pillStyle]}>
                        <Text dynamicTypeRamp="caption1" style={[styles.kindLabel, labelStyle]}>
                          {categoryLabel}
                        </Text>
                      </View>
                      <View style={styles.durationPill}>
                        <Text dynamicTypeRamp="caption1" style={styles.durationLabel}>
                          {durationText}
                        </Text>
                      </View>
                    </View>
                    <Text dynamicTypeRamp="headline" style={styles.recordingTitle}>{recording.title}</Text>
                    {recording.excerpt ? (
                      <Text dynamicTypeRamp="subheadline" numberOfLines={2} ellipsizeMode="tail" style={styles.excerpt}>
                        {recording.excerpt}
                      </Text>
                    ) : null}
                    <View style={styles.cardFooter}>
                      <Text dynamicTypeRamp="footnote" style={styles.footerMeta}>{metaText}</Text>
                      <View style={styles.footerRight}>
                        <View accessible={false} style={styles.miniWave}>
                          {waveHeights.map((height, barIndex) => (
                            <View
                              key={barIndex}
                              style={[styles.miniWaveBar, waveBarStyle, { height }]}
                            />
                          ))}
                        </View>
                        <ChevronRight size={16} color={palette.mutedForeground} strokeWidth={2} accessible={false} />
                      </View>
                    </View>
                  </ContentSurface>
                </Pressable>
              );
            })}
          </View>
        ))}
        {loadingMore && canLoad ? <ListLoadingFooter /> : null}
        {history && history.rows.length > 0 && !history.hasMore && canLoad && !loadFailed && (
          <Text dynamicTypeRamp="caption1" style={styles.footerEnd}>没有更多数据了</Text>
        )}
      </>
    );
  }

  return (
    <View style={styles.screen}>
      <FloatingHeader
        onBack={() => router.back()}
        onHeightChange={setHeaderHeight}
        right={activeTab === '全部' && history && history.rows.length > 0 ? (
          <View style={styles.listHeader}>
            {floating && <GlassSurface pointerEvents="none" fallbackColor={`${palette.surface}F0`} style={styles.headerGlass} />}
            <Text dynamicTypeRamp="caption1" style={styles.mutedCaption}>共 {history.total} 条</Text>
          </View>
        ) : null}
      />

      <ScrollView
        key={activeTab}
        style={styles.fill}
        automaticallyAdjustContentInsets={false}
        contentInsetAdjustmentBehavior="never"
        contentContainerStyle={[
          styles.listContent,
          {
            paddingTop: insets.top + headerHeight + 4,
            paddingBottom: tabBottom + tabHeight + 16,
            paddingLeft: 16 + insets.left,
            paddingRight: 16 + insets.right,
          },
        ]}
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
        {activeTab === '全部' && renderContent()}
      </ScrollView>

      <View
        pointerEvents="box-none"
        onLayout={event => setTabHeight(event.nativeEvent.layout.height)}
        style={[styles.tabDock, { bottom: tabBottom, left: 16 + insets.left, right: 16 + insets.right }]}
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
    </View>
  );
}

const useStyles = createStyles((palette, _featureColors, dark) => ({
  screen: { flex: 1, backgroundColor: palette.screen },
  fill: { flex: 1 },
  headerGlass: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0 },
  emptyContent: { flexGrow: 1 },
  listContent: { flexGrow: 1 },
  action: { alignSelf: 'flex-start', justifyContent: 'flex-start' },
  actionLabel: { color: palette.selection, textAlign: 'left' },
  listHeader: { flexShrink: 1, minHeight: 48, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', alignContent: 'center', paddingHorizontal: 16, paddingVertical: 8 },
  mutedCaption: { ...Typography.caption1, color: palette.mutedForeground },
  sectionBlock: { marginTop: 8 },
  sectionLabel: { ...Typography.footnoteEmphasized, color: palette.mutedForeground, paddingHorizontal: 6, marginBottom: 10 },
  recordingItem: { marginBottom: 12 },
  pressed: { opacity: DIMMED_OPACITY },
  recordingCard: { padding: 18, borderRadius: 22, gap: 10 },
  cardHeader: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  kindPill: { borderRadius: 12, paddingHorizontal: 9, paddingVertical: 4 },
  familyPill: { backgroundColor: palette.warmSurface },
  inspirationPill: { backgroundColor: palette.selectionSurface },
  freePill: { backgroundColor: palette.successSurface },
  kindLabel: { ...Typography.caption1Emphasized },
  familyLabel: { color: palette.warm },
  inspirationLabel: { color: palette.selection },
  freeLabel: { color: palette.success },
  durationPill: { borderRadius: 12, paddingHorizontal: 9, paddingVertical: 4, backgroundColor: palette.muted },
  durationLabel: { ...Typography.caption1Emphasized, fontVariant: ['tabular-nums'], color: palette.subtleForeground },
  recordingTitle: { ...Typography.headline, color: palette.foreground },
  excerpt: { ...Typography.subhead, color: palette.mutedForeground },
  cardFooter: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginTop: 2 },
  footerMeta: { ...Typography.footnote, color: palette.mutedForeground, flexShrink: 1 },
  footerRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  miniWave: { flexDirection: 'row', alignItems: 'center', gap: 2.5, height: 16 },
  miniWaveBar: { width: 2.5, borderRadius: 2 },
  familyWaveBar: { backgroundColor: `${palette.warm}${dark ? 'CC' : 'A8'}` },
  inspirationWaveBar: { backgroundColor: `${palette.accent}${dark ? 'CC' : 'B8'}` },
  freeWaveBar: { backgroundColor: `${palette.success}${dark ? 'CC' : 'A8'}` },
  recordingMeta: { ...Typography.footnote, marginTop: 6, color: palette.mutedForeground },
  footerEnd: { ...Typography.caption1, paddingVertical: 16, textAlign: 'center', color: palette.mutedForeground },
  tabDock: { position: 'absolute', left: 16, right: 16, alignItems: 'center' },
  tabs: { width: '100%', maxWidth: 280, flexDirection: 'row', padding: 4, borderRadius: 9999 },
  tab: { flex: 1, minHeight: 44, paddingVertical: 8, alignItems: 'center', justifyContent: 'center', borderRadius: 9999 },
  selectedTab: { backgroundColor: palette.primary },
  tabLabel: { ...Typography.subheadEmphasized, textAlign: 'center', color: palette.subtleForeground },
  selectedTabLabel: { color: palette.primaryForeground },
}));
