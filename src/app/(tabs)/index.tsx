import { GlassEmptyTab } from '@/components/ui/common/glass-empty-tab';
import { ContentPressable } from '@/components/ui/common/content-surface';
import { GlassPressable, GlassScreen } from '@/components/ui/common/glass-surface';
import { HomeHeroCard } from '@/components/home/home-hero-card';
import { ListLoadingFooter, ScreenLoading } from '@/components/ui/common/screen-loading';
import { FamilyTopicCard, InspirationTopicCard } from '@/components/home/home-topic-cards';
import { createStyles, usePalette } from '@/hooks/use-theme';
import { DIMMED_OPACITY } from '@/constants/interaction';
import { Typography } from '@/constants/typography';
import { homeRecordingParams } from '@/features/recorder/recording-model';
import { getRecommendedTopics } from '@/services/topicService';
import { useAuth } from '@/store/AuthContext';
import type { TopicItem } from '@/types/topic';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState } from 'react';
import { FlatList, Pressable, RefreshControl, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

export type { TopicItem };

const PAGE_SIZE = 10;
const recommendationFilters = [
  { id: 'all', label: '全部' },
  { id: 'family', label: '家人点题' },
  { id: 'idea', label: '灵感话题' },
] as const;

type RecommendationFilter = (typeof recommendationFilters)[number]['id'];

const isFamilyTopic = (topic: TopicItem) =>
  topic.category === 'family_prompt' || topic.source_kind === 'family_prompt';

export default function HomeScreen() {
  const styles = useStyles();
  const palette = usePalette();
  const { user } = useAuth();
  const identityHome = user?.identity === 'junior' || user?.identity === 'enterprise';
  const insets = useSafeAreaInsets();
  const { width, fontScale } = useWindowDimensions();
  const stackTopics = fontScale >= 1.5 || width - insets.left - insets.right < 360;

  const openRecorder = (topic?: TopicItem) => {
    router.push({ pathname: '/recorder', params: homeRecordingParams(topic) });
  };
  const [filter, setFilter] = useState<RecommendationFilter>('all');
  const [topics, setTopics] = useState<TopicItem[]>([]);
  const [topicsUnavailable, setTopicsUnavailable] = useState(false);
  const [page, setPage] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const onEndReachedCalledDuringMomentum = useRef(true);

  const recommendations: Record<RecommendationFilter, TopicItem[]> = {
    all: topics,
    family: topics.filter(isFamilyTopic),
    idea: topics.filter(topic => !isFamilyTopic(topic)),
  };

  const fetchTopics = useCallback(
    (targetPage: number) => getRecommendedTopics(targetPage, PAGE_SIZE)
      .then(res => {
        setTopicsUnavailable(false);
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
            const existingIds = new Set(prev.map((i) => i.topic_id));
            const uniqueNew = newItems.filter((i) => !existingIds.has(i.topic_id));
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
      .catch(() => {
        // 离线冷启动时也要保留首页的录音入口。
        setTopicsUnavailable(true);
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
    return fetchTopics(targetPage);
  }, [fetchTopics]);

  useEffect(() => {
    if (identityHome) return;
    void fetchTopics(1);
  }, [fetchTopics, identityHome]);

  const handleRefresh = useCallback(() => {
    loadTopics(1, true);
  }, [loadTopics]);

  const handleLoadMore = useCallback(() => {
    if (onEndReachedCalledDuringMomentum.current) {
      return;
    }
    if (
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
      return <ScreenLoading label="正在加载话题" />;
    }

    return (
      <View style={styles.emptyState}>
        <Text dynamicTypeRamp="body" style={styles.emptyLabel}>
          {topicsUnavailable ? '暂时无法加载话题，仍可录音和查看本机记录。' : '暂无灵感话题'}
        </Text>
        <Pressable onPress={() => loadTopics(1)} accessibilityRole="button" style={({ pressed }) => [styles.refreshAction, pressed && styles.pressed]}>
          <Text dynamicTypeRamp="footnote" style={styles.refreshLabel}>重新加载</Text>
        </Pressable>
      </View>
    );
  };

  const renderFooter = () => {
    if (topics.length === 0) return null;

    if (isLoadingMore) return <ListLoadingFooter label="正在加载更多话题" />;

    return null;
  };

  const renderItem = ({ item }: { item: TopicItem }) => {
    if (isFamilyTopic(item)) {
      return (
        <FamilyTopicCard
          topic={item}
          stacked={stackTopics}
          onRecord={() => openRecorder(item)}
        />
      );
    }

    return (
      <InspirationTopicCard
        topic={item}
        stacked={stackTopics}
        onRecord={() => openRecorder(item)}
      />
    );
  };

  if (user?.identity === 'junior') {
    return <GlassEmptyTab title="首页" subtitle="晚辈" icon="people-outline" message="这里还没有内容" />;
  }
  if (user?.identity === 'enterprise') {
    return <GlassEmptyTab title="首页" subtitle="企业用户" icon="business-outline" message="这里还没有内容" />;
  }

  return (
    <GlassScreen>
      <StatusBar style="auto" />
      <SafeAreaView style={styles.fill} edges={['top', 'left', 'right']}>
        <FlatList<TopicItem>
          data={recommendations[filter]}
          keyExtractor={item => `${isFamilyTopic(item) ? 'family' : 'idea'}-${item.topic_id}`}
          renderItem={renderItem}
          ItemSeparatorComponent={TopicSeparator}
          ListFooterComponent={renderFooter}
          ListEmptyComponent={renderEmpty}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[styles.content, { paddingBottom: 110 + insets.bottom }]}
          refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={handleRefresh} tintColor={palette.mutedForeground} colors={[palette.primary]} />}
          onEndReached={handleLoadMore}
          onEndReachedThreshold={0.2}
          onMomentumScrollBegin={() => { onEndReachedCalledDuringMomentum.current = false; }}
          ListHeaderComponent={<>
          <View style={styles.header}>
            <View style={styles.brand}>
              <View style={styles.fill}>
                <Text accessibilityRole="header" dynamicTypeRamp="largeTitle" style={styles.title}>美刻</Text>
                <Text dynamicTypeRamp="subheadline" style={styles.caption}>此刻，即美好</Text>
              </View>
            </View>
            <GlassPressable
              accessibilityLabel="录音列表"
              onPress={() => router.push('/recorder/list')}
              surfaceStyle={styles.recordingsButton}
            >
              <Ionicons name="list-outline" size={20} color={palette.subtleForeground} />
            </GlassPressable>
          </View>

          <HomeHeroCard onRecord={() => openRecorder()} />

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
                      {label}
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
  const styles = useStyles();
  return <View style={styles.topicSeparator} />;
}

const useStyles = createStyles(palette => ({
  fill: { flex: 1 },
  content: { paddingHorizontal: 20, paddingTop: 16, width: '100%', maxWidth: 640, alignSelf: 'center' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 28 },
  brand: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 10 },
  recordingsButton: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  title: { ...Typography.largeTitle, color: palette.foreground },
  caption: { ...Typography.subhead, marginTop: 6, color: palette.mutedForeground },
  sectionHeader: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 12 },
  sectionTitle: { ...Typography.title2, color: palette.foreground },
  filters: { flexDirection: 'row', flexWrap: 'wrap', maxWidth: '100%', gap: 8 },
  filter: { minHeight: 44, borderRadius: 22, paddingHorizontal: 12, paddingVertical: 8, justifyContent: 'center' },
  selectedFilter: { backgroundColor: palette.selectionSurface },
  filterLabel: { ...Typography.footnoteEmphasized, color: palette.subtleForeground, textAlign: 'center' },
  selectedFilterLabel: { color: palette.selection },
  topicSeparator: { height: 12 },
  pressed: { opacity: DIMMED_OPACITY },
  emptyState: { alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 64 },
  emptyLabel: { ...Typography.body, color: palette.mutedForeground },
  refreshAction: { minHeight: 44, justifyContent: 'center', marginTop: 8 },
  refreshLabel: { ...Typography.footnoteEmphasized, color: palette.selection },
}));
