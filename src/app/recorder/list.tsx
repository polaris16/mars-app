import { ContentSurface } from '@/components/content-surface';
import { GlassBackToolbar } from '@/components/glass-back-toolbar';
import { RecordingEmptyState } from '@/components/recording-empty-state';
import { Palette, SCREEN_BACKGROUND } from '@/constants/colors';
import { DIMMED_OPACITY } from '@/constants/interaction';
import { Typography } from '@/constants/typography';
import { getRecordingSessions } from '@/services/recordingService';
import type { RecordingSession } from '@/types/recording';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

const PAGE_SIZE = 10;

function formatRecordingDate(value: string | null): string {
  if (!value) return '尚未录制';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString('zh-CN', {
    month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit',
  });
}

function formatRecordingDuration(durationMs: number): string {
  const seconds = Math.floor(durationMs / 1000);
  return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
}

export default function RecordingListPage() {
  const router = useRouter();
  const [recordings, setRecordings] = useState<RecordingSession[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');
  const pageRef = useRef(0);
  const totalRef = useRef(0);
  const loadingRef = useRef(false);
  const requestIdRef = useRef(0);

  const loadFirstPage = useCallback(async () => {
    if (loadingRef.current) return;
    loadingRef.current = true;
    const requestId = ++requestIdRef.current;
    setLoading(true);
    setError('');
    pageRef.current = 0;
    try {
      const response = await getRecordingSessions(1, PAGE_SIZE);
      if (requestId !== requestIdRef.current) return;
      setRecordings(response.items);
      setTotal(response.total);
      totalRef.current = response.total;
      pageRef.current = response.page;
    } catch (loadError) {
      if (requestId === requestIdRef.current) {
        setError(loadError instanceof Error ? loadError.message : '加载记录失败，请稍后重试。');
      }
    } finally {
      if (requestId === requestIdRef.current) {
        loadingRef.current = false;
        setLoading(false);
      }
    }
  }, []);

  const loadMore = useCallback(async () => {
    if (loadingRef.current || pageRef.current === 0 || recordings.length >= totalRef.current) return;
    loadingRef.current = true;
    const requestId = requestIdRef.current;
    setLoadingMore(true);
    setError('');
    try {
      const response = await getRecordingSessions(pageRef.current + 1, PAGE_SIZE);
      if (requestId !== requestIdRef.current) return;
      setRecordings(current => {
        const existingIds = new Set(current.map(item => item.session_id));
        return [...current, ...response.items.filter(item => !existingIds.has(item.session_id))];
      });
      setTotal(response.total);
      totalRef.current = response.total;
      pageRef.current = response.page;
    } catch (loadError) {
      if (requestId === requestIdRef.current) {
        setError(loadError instanceof Error ? loadError.message : '加载更多失败，请稍后重试。');
      }
    } finally {
      if (requestId === requestIdRef.current) {
        loadingRef.current = false;
        setLoadingMore(false);
      }
    }
  }, [recordings.length]);

  useFocusEffect(useCallback(() => {
    void loadFirstPage();
  }, [loadFirstPage]));

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <StatusBar barStyle="dark-content" />
      <View style={styles.header}>
        <GlassBackToolbar title="历史" onBack={() => router.back()} />
      </View>

      {loading && recordings.length === 0 ? (
        <View style={styles.centered}><ActivityIndicator size="large" color={Palette.mutedForeground} /></View>
      ) : error && recordings.length === 0 ? (
        <Pressable accessibilityRole="button" onPress={() => void loadFirstPage()} style={({ pressed }) => [styles.errorState, pressed && styles.pressed]}>
          <Text dynamicTypeRamp="body" style={styles.errorLabel}>{error} 点击重试</Text>
        </Pressable>
      ) : recordings.length === 0 ? (
        <ScrollView style={styles.fill} contentContainerStyle={styles.emptyContent} showsVerticalScrollIndicator={false}>
          <RecordingEmptyState icon="document-text-outline" />
        </ScrollView>
      ) : <ScrollView
        style={styles.fill}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        onScroll={({ nativeEvent }) => {
          const { layoutMeasurement, contentOffset, contentSize } = nativeEvent;
          if (layoutMeasurement.height + contentOffset.y >= contentSize.height - 80) void loadMore();
        }}
        scrollEventThrottle={250}
      >
        <View style={styles.listHeader}>
          <Text dynamicTypeRamp="caption1" style={styles.mutedCaption}>共 {total} 条</Text>
          <View style={styles.sort}><Text dynamicTypeRamp="subheadline" style={styles.sortLabel}>按时间</Text><Ionicons name="swap-vertical" size={16} color={Palette.foreground} /></View>
        </View>

        {recordings.map(recording => (
          <Pressable
            key={recording.session_id}
            accessibilityRole="button"
            accessibilityLabel={`打开录音：${recording.title}`}
            onPress={() => router.push({ pathname: '/recorder', params: { topic: recording.topic_title ?? recording.title, recordingId: String(recording.session_id) } })}
            style={({ pressed }) => [styles.recordingItem, pressed && styles.pressed]}
          >
            <ContentSurface style={styles.recordingCard}>
            <View style={styles.recordingRow}>
              <View style={styles.fill}>
                <View style={styles.titleRow}>
                  <Text dynamicTypeRamp="headline" style={styles.recordingTitle}>{recording.title + " . " + recording.topic_title}</Text>
                  <View style={styles.fragmentBadge}><Text dynamicTypeRamp="caption1" style={styles.mutedCaption}>{recording.fragment_count} 段</Text></View>
                </View>
                <Text dynamicTypeRamp="footnote" style={styles.recordingMeta}>{formatRecordingDate(recording.last_recorded_at ?? recording.created_at)} · {formatRecordingDuration(recording.duration_ms)}</Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color={Palette.mutedForeground} style={styles.chevron} />
            </View>
            </ContentSurface>
          </Pressable>
        ))}
        {loadingMore ? <ActivityIndicator style={styles.loadingMore} color={Palette.mutedForeground} /> : null}
        {error ? <Pressable accessibilityRole="button" onPress={() => void loadMore()} style={({ pressed }) => pressed && styles.pressed}><Text dynamicTypeRamp="caption1" style={styles.footerError}>{error} 点击重试</Text></Pressable> : null}
        {recordings.length >= total ? <Text dynamicTypeRamp="caption1" style={styles.footerEnd}>没有更多数据了</Text> : null}
      </ScrollView>}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: SCREEN_BACKGROUND },
  fill: { flex: 1 },
  header: { minHeight: 64, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 8 },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  errorState: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  errorLabel: { ...Typography.body, textAlign: 'center', color: Palette.destructive },
  emptyContent: { flexGrow: 1 },
  listContent: { paddingHorizontal: 16, paddingTop: 10, paddingBottom: 32 },
  listHeader: { marginBottom: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 8 },
  mutedCaption: { ...Typography.caption1, color: Palette.mutedForeground },
  sort: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  sortLabel: { ...Typography.subhead, color: Palette.foreground },
  recordingItem: { marginBottom: 12 },
  pressed: { opacity: DIMMED_OPACITY },
  recordingCard: { padding: 20, borderRadius: 24 },
  recordingRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  titleRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  recordingTitle: { ...Typography.headline, flexShrink: 1, color: Palette.foreground },
  fragmentBadge: { borderRadius: 4, backgroundColor: Palette.muted, paddingHorizontal: 6, paddingVertical: 3 },
  recordingMeta: { ...Typography.footnote, marginTop: 6, color: Palette.mutedForeground },
  chevron: { width: 20, height: 20, textAlign: 'center', textAlignVertical: 'center' },
  loadingMore: { paddingVertical: 16 },
  footerError: { ...Typography.caption1, paddingVertical: 16, textAlign: 'center', color: Palette.destructive },
  footerEnd: { ...Typography.caption1, paddingVertical: 16, textAlign: 'center', color: Palette.mutedForeground },
});
