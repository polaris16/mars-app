import { Palette } from '@/constants/colors';
import { DIMMED_OPACITY } from '@/constants/interaction';
import { Typography } from '@/constants/typography';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Pressable, RefreshControl, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { GlassPressable, GlassScreen } from '@/components/glass-surface';
import { ContentPressable } from '@/components/content-surface';
import { DarkButton } from '@/components/dark-button';
import { HomeHeroCard } from '@/components/home-hero-card';
import { FamilyTopicCard, InspirationTopicCard } from '@/components/home-topic-cards';
import { familyPrompts, type FamilyPrompt } from '@/constants/home-family-prompts';
import { getRecommendedTopics } from '@/services/topicService';
import { createRecordingSession } from '@/services/recordingService';
import type { TopicItem } from '@/types/topic';

export type { TopicItem };

const PAGE_SIZE = 10;
const recommendationFilters = [
  { id: 'all', label: '全部' },
  { id: 'family', label: '家人点题' },
  { id: 'idea', label: '灵感话题' },
] as const;

type RecommendationFilter = (typeof recommendationFilters)[number]['id'];
type Recommendation = FamilyPrompt | { kind: 'idea'; topic: TopicItem };

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const { width, fontScale } = useWindowDimensions();
  const stackTopics = fontScale >= 1.5 || width - insets.left - insets.right < 360;
  const [openingTopicId, setOpeningTopicId] = useState<number | null>(null);
  const creatingSession = useRef(false);
  const openRecorder = async (topic: string, topicId?: number) => {
    if (creatingSession.current) return;
    if (!topicId) {
      router.push({ pathname: '/recorder', params: { topic } });
      return;
    }

    creatingSession.current = true;
    setOpeningTopicId(topicId);
    try {
      const session = await createRecordingSession({
        topic_id: topicId,
        title: '未命名',
        visibility: 'public',
      });
      router.push({ pathname: '/recorder', params: { topic, recordingId: String(session.id), newSession: '1' } });
    } catch (error) {
      Alert.alert('无法开始录音', error instanceof Error ? error.message : '创建录音会话失败，请稍后重试。');
    } finally {
      creatingSession.current = false;
      setOpeningTopicId(null);
    }
  };
  const [filter, setFilter] = useState<RecommendationFilter>('all');
  const [topics, setTopics] = useState<TopicItem[]>([]);
  const [page, setPage] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [loadMoreError, setLoadMoreError] = useState<string | null>(null);
  const onEndReachedCalledDuringMomentum = useRef(true);

  const ideas = topics.map(topic => ({ kind: 'idea' as const, topic }));
  const allRecommendations = [
    ...familyPrompts.flatMap((prompt, index): Recommendation[] => {
      const idea = ideas[index];
      return idea ? [prompt, idea] : [prompt];
    }),
    ...ideas.slice(familyPrompts.length),
  ];
  const recommendations = { all: allRecommendations, family: familyPrompts, idea: ideas };

  const fetchTopics = useCallback(
    (targetPage: number) => getRecommendedTopics(targetPage, PAGE_SIZE)
      .then(res => {
        const newItems = res?.items ?? [];
        const total = typeof res?.total === 'number' ? res.total : undefined;

        if (targetPage === 1) {
          setTopics(newItems);
          setPage(1);
          const reachedEnd =
            newItems.length === 0 ||
            newItems.length < PAGE_SIZE ||
            (total !== undefined && newItems.length >= total);
          setHasMore(!reachedEnd);
        } else {
          setTopics((prev) => {
            const existingIds = new Set(prev.map((i) => i.id));
            const uniqueNew = newItems.filter((i) => !existingIds.has(i.id));
            const updated = [...prev, ...uniqueNew];
            const reachedEnd =
              newItems.length === 0 ||
              newItems.length < PAGE_SIZE ||
              (total !== undefined && updated.length >= total);
            setHasMore(!reachedEnd);
            return updated;
          });
          setPage(targetPage);
        }
      })
      .catch((err: unknown) => {
        const message =
          err instanceof Error ? err.message : '获取推荐话题失败';
        if (targetPage === 1) {
          setError(message);
        } else {
          setLoadMoreError(message);
        }
      })
      .finally(() => {
        setIsLoading(false);
        setIsRefreshing(false);
        setIsLoadingMore(false);
      }),
    []
  );

  const loadTopics = useCallback((targetPage: number, isRefresh = false) => {
    if (isRefresh) {
      setIsRefreshing(true);
    } else if (targetPage === 1) {
      setIsLoading(true);
    } else {
      setIsLoadingMore(true);
    }
    if (targetPage === 1) setError(null);
    setLoadMoreError(null);
    return fetchTopics(targetPage);
  }, [fetchTopics]);

  useEffect(() => {
    void fetchTopics(1);
  }, [fetchTopics]);

  const handleRefresh = useCallback(() => {
    loadTopics(1, true);
  }, [loadTopics]);

  const handleLoadMore = useCallback(() => {
    if (onEndReachedCalledDuringMomentum.current) {
      return;
    }
    if (
      filter === 'family' ||
      isLoading ||
      isLoadingMore ||
      isRefreshing ||
      !hasMore ||
      topics.length === 0
    ) {
      return;
    }
    onEndReachedCalledDuringMomentum.current = true;
    loadTopics(page + 1);
  }, [
    filter,
    isLoading,
    isLoadingMore,
    isRefreshing,
    hasMore,
    topics.length,
    page,
    loadTopics,
  ]);

  const renderEmpty = () => {
    if (isLoading) {
      return (
        <View style={styles.loadingState}>
          <ActivityIndicator size="large" color={Palette.primary} />
          <Text dynamicTypeRamp="caption1" style={styles.statusCaption}>正在获取灵感话题...</Text>
        </View>
      );
    }

    if (error) {
      return (
        <View style={styles.errorState}>
          <Ionicons name="alert-circle-outline" size={40} color={Palette.destructive} />
          <Text dynamicTypeRamp="subheadline" style={styles.errorMessage}>{error}</Text>
          <DarkButton label="点击重试" onPress={() => loadTopics(1)} style={styles.retryButton} />
        </View>
      );
    }

    return (
      <View style={styles.emptyState}>
        <Text dynamicTypeRamp="body" style={styles.emptyLabel}>暂无灵感话题</Text>
        <Pressable onPress={() => loadTopics(1)} accessibilityRole="button" style={({ pressed }) => [styles.refreshAction, pressed && styles.pressed]}>
          <Text dynamicTypeRamp="body" style={styles.refreshLabel}>刷新试试</Text>
        </Pressable>
      </View>
    );
  };

  const renderFooter = () => {
    if (filter === 'family') return null;
    if (filter === 'all' && topics.length === 0) return renderEmpty();

    if (isLoadingMore) {
      return (
        <View style={styles.loadingMore}>
          <ActivityIndicator size="small" color={Palette.mutedForeground} />
          <Text dynamicTypeRamp="caption1" style={styles.statusCaption}>正在加载更多话题...</Text>
        </View>
      );
    }

    if (loadMoreError) {
      return (
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            onEndReachedCalledDuringMomentum.current = false;
            handleLoadMore();
          }}
          style={({ pressed }) => [styles.footerAction, pressed && styles.pressed]}
        >
          <Text dynamicTypeRamp="footnote" style={styles.loadMoreError}>
            {loadMoreError}，点击重试
          </Text>
        </Pressable>
      );
    }

    return null;
  };

  const renderItem = ({ item }: { item: Recommendation }) => {
    if (item.kind === 'family') {
      return <FamilyTopicCard prompt={item} stacked={stackTopics} onRecord={() => void openRecorder(item.title)} />;
    }

    const { topic } = item;
    return <InspirationTopicCard topic={topic} stacked={stackTopics} opening={openingTopicId === topic.id} onRecord={() => void openRecorder(topic.title, topic.id)} />;
  };

  return (
    <GlassScreen>
      <StatusBar style="dark" />
      <SafeAreaView style={styles.fill} edges={['top', 'left', 'right']}>
        <FlatList<Recommendation>
          data={recommendations[filter]}
          extraData={openingTopicId}
          keyExtractor={item => item.kind === 'family' ? `family-${item.id}` : `idea-${item.topic.id}`}
          renderItem={renderItem}
          ItemSeparatorComponent={TopicSeparator}
          ListFooterComponent={renderFooter}
          ListEmptyComponent={renderEmpty}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[styles.content, { paddingBottom: 110 + insets.bottom }]}
          refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={handleRefresh} tintColor={Palette.mutedForeground} colors={[Palette.primary]} />}
          onEndReached={handleLoadMore}
          onEndReachedThreshold={0.2}
          onMomentumScrollBegin={() => { onEndReachedCalledDuringMomentum.current = false; }}
          ListHeaderComponent={<>
          <View style={styles.header}>
            <View style={styles.brand}>
              <View style={styles.fill}>
                <Text accessibilityRole="header" dynamicTypeRamp="largeTitle" style={styles.brandName}>美刻</Text>
                <Text dynamicTypeRamp="subheadline" style={styles.caption}>此刻，即美好</Text>
              </View>
            </View>
            <GlassPressable
              accessibilityLabel="录音列表"
              onPress={() => router.push('/recorder/list')}
              surfaceStyle={styles.recordingsButton}
            >
              <Ionicons name="list-outline" size={20} color={Palette.subtleForeground} />
            </GlassPressable>
          </View>

          <HomeHeroCard onRecord={() => void openRecorder('自由畅聊 / 即兴倾诉')} />

          <View style={styles.sectionHeader}>
            <Text accessibilityRole="header" dynamicTypeRamp="title2" style={styles.sectionTitle}>推荐话题</Text>
            <View style={styles.filters}>
              {recommendationFilters.map(({ id, label }) => {
                const selected = filter === id;
                return (
                  <ContentPressable
                    key={id}
                    accessibilityState={{ selected }}
                    onPress={() => setFilter(id)}
                    surfaceStyle={[styles.filter, selected && styles.selectedFilter]}
                  >
                    <Text dynamicTypeRamp="footnote" style={[styles.filterLabel, selected && styles.selectedFilterLabel]}>
                      {`${label} (${recommendations[id].length})`}
                    </Text>
                  </ContentPressable>
                );
              })}
            </View>
          </View>
          </>}
        />
      </SafeAreaView>
    </GlassScreen>
  );
}

function TopicSeparator() {
  return <View style={styles.topicSeparator} />;
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { paddingHorizontal: 20, paddingTop: 16, width: '100%', maxWidth: 640, alignSelf: 'center' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 28 },
  brand: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 10 },
  recordingsButton: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  brandName: { ...Typography.largeTitle, color: Palette.foreground },
  caption: { ...Typography.subhead, marginTop: 6, color: Palette.mutedForeground },
  sectionHeader: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 12 },
  sectionTitle: { ...Typography.title2, color: Palette.foreground },
  filters: { flexDirection: 'row', flexWrap: 'wrap', maxWidth: '100%', gap: 8 },
  filter: { minHeight: 44, borderRadius: 22, paddingHorizontal: 12, paddingVertical: 8, justifyContent: 'center' },
  selectedFilter: { backgroundColor: Palette.selectionSurface },
  filterLabel: { ...Typography.footnoteEmphasized, color: Palette.subtleForeground, textAlign: 'center' },
  selectedFilterLabel: { color: Palette.selection },
  topicSeparator: { height: 12 },
  loadingState: { alignItems: 'center', justifyContent: 'center', gap: 12, paddingVertical: 80 },
  loadingMore: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 20 },
  statusCaption: { ...Typography.caption1, color: Palette.mutedForeground },
  errorState: { alignItems: 'center', justifyContent: 'center', gap: 12, paddingVertical: 64 },
  errorMessage: { ...Typography.subhead, color: Palette.mutedForeground, textAlign: 'center', paddingHorizontal: 24 },
  retryButton: { marginTop: 8 },
  pressed: { opacity: DIMMED_OPACITY },
  emptyState: { alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 64 },
  emptyLabel: { ...Typography.body, color: Palette.mutedForeground },
  refreshAction: { minHeight: 44, justifyContent: 'center', marginTop: 8 },
  refreshLabel: { ...Typography.body, color: Palette.selection },
  footerAction: { alignItems: 'center', justifyContent: 'center', paddingVertical: 20 },
  loadMoreError: { ...Typography.footnote, color: Palette.destructive },
});
