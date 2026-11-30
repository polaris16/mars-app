import { Typography } from '@/constants/typography';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Pressable, RefreshControl, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { GlassPressable, GlassScreen } from '@/components/glass-surface';
import { ContentPressable, ContentSurface } from '@/components/content-surface';
import { FamilyTopicCard, InspirationTopicCard } from '@/components/home-topic-cards';
import { familyPrompts, type FamilyPrompt } from '@/constants/home-family-prompts';
import { useTheme } from '@/hooks/use-theme';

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
  const { accentBlue, accentBlueMuted } = useTheme();
  const { width, fontScale } = useWindowDimensions();
  const stackTopics = fontScale >= 1.5 || width - insets.left - insets.right < 360;
  const openRecorder = async (topic: string, topicId?: number) => {
    if (!topicId) {
      router.push({ pathname: '/recorder', params: { topic } });
      return;
    }

    try {
      const session = await createRecordingSession({
        topic_id: topicId,
        title: '未命名',
        visibility: 'public',
      });
      router.push({ pathname: '/recorder', params: { topic, recordingId: String(session.id) } });
    } catch (error) {
      Alert.alert('无法开始录音', error instanceof Error ? error.message : '创建录音会话失败，请稍后重试。');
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
        <View className="items-center justify-center py-20">
          <ActivityIndicator size="large" color="#171717" />
          <Text dynamicTypeRamp="caption1" style={Typography.caption1} className="mt-3 text-[#616161]">正在获取灵感话题...</Text>
        </View>
      );
    }

    if (error) {
      return (
        <View className="items-center justify-center gap-3 py-16">
          <Ionicons name="alert-circle-outline" size={40} color="#B42318" />
          <Text dynamicTypeRamp="subheadline" style={Typography.subhead} className="text-center text-[#616161] px-6">{error}</Text>
          <Pressable
            onPress={() => loadTopics(1)}
            accessibilityRole="button"
            className="mt-2 min-h-11 items-center justify-center rounded-full bg-[#171717] px-5 py-2.5"
          >
            <Text dynamicTypeRamp="headline" style={Typography.headline} className="text-white">点击重试</Text>
          </Pressable>
        </View>
      );
    }

    return (
      <View className="items-center justify-center gap-2 py-16">
        <Text dynamicTypeRamp="body" style={Typography.body} className="text-[#616161]">暂无灵感话题</Text>
        <Pressable onPress={() => loadTopics(1)} className="mt-2 min-h-11 justify-center" accessibilityRole="button">
          <Text dynamicTypeRamp="body" style={[Typography.body, { color: accentBlue }]}>刷新试试</Text>
        </Pressable>
      </View>
    );
  };

  const renderFooter = () => {
    if (filter === 'family') return null;
    if (filter === 'all' && topics.length === 0) return renderEmpty();

    if (isLoadingMore) {
      return (
        <View className="flex-row items-center justify-center gap-2 py-5">
          <ActivityIndicator size="small" color="#616161" />
          <Text dynamicTypeRamp="caption1" style={Typography.caption1} className="text-[#616161]">正在加载更多话题...</Text>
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
          className="items-center justify-center py-5"
        >
          <Text dynamicTypeRamp="footnote" style={Typography.footnote} className="text-[#B42318]">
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
    return <InspirationTopicCard topic={topic} stacked={stackTopics} onRecord={() => void openRecorder(topic.title, topic.id)} />;
  };

  return (
    <GlassScreen>
      <StatusBar style="dark" />
      <SafeAreaView style={styles.fill} edges={['top', 'left', 'right']}>
        <FlatList<Recommendation>
          data={recommendations[filter]}
          keyExtractor={item => item.kind === 'family' ? `family-${item.id}` : `idea-${item.topic.id}`}
          renderItem={renderItem}
          ItemSeparatorComponent={TopicSeparator}
          ListFooterComponent={renderFooter}
          ListEmptyComponent={renderEmpty}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[styles.content, { paddingBottom: 110 + insets.bottom }]}
          refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={handleRefresh} tintColor="#616161" colors={['#171717']} />}
          onEndReached={handleLoadMore}
          onEndReachedThreshold={0.2}
          onMomentumScrollBegin={() => { onEndReachedCalledDuringMomentum.current = false; }}
          ListHeaderComponent={<>
          <View style={styles.header}>
            <View style={[styles.brand, { flex: 1, minWidth: 0 }]}>
              <View style={{ flex: 1 }}><Text accessibilityRole="header" dynamicTypeRamp="largeTitle" style={styles.brandName}>美刻</Text><Text dynamicTypeRamp="subheadline" style={styles.caption}>此刻，即美好</Text></View>
            </View>
            <GlassPressable
              accessibilityLabel="录音列表"
              onPress={() => router.push('/recorder/list')}
              surfaceStyle={styles.recordingsButton}
            >
              <Ionicons name="list-outline" size={20} color="#404040" />
            </GlassPressable>
          </View>

          <ContentSurface style={styles.hero}>
            <Text dynamicTypeRamp="title1" style={styles.heroTitle}>用声音，{'\n'}收藏生活</Text>
            <Text dynamicTypeRamp="subheadline" style={styles.heroDescription}>不必准备，让想说的话自然发生</Text>
            <View accessible={false} style={styles.wave}>
              {[12, 23, 16, 32, 20, 42, 28, 18, 34, 48, 30, 20, 38, 26, 16, 30, 44, 24, 14, 26, 18, 10].map((height, index) => (
                <View key={index} style={[styles.waveBar, { height, backgroundColor: index > 7 && index < 15 ? accentBlue : accentBlueMuted }]} />
              ))}
            </View>
            <ContentPressable tone="dark" accessibilityLabel="说两句，开始自由畅聊" onPress={() => openRecorder('自由畅聊 / 即兴倾诉')} style={styles.recordAction} surfaceStyle={styles.recordButton}>
              <Ionicons name="mic-outline" size={21} color="#FFFFFF" /><Text dynamicTypeRamp="headline" style={styles.recordLabel}>说两句</Text>
            </ContentPressable>
          </ContentSurface>

          <View style={styles.sectionHeader}>
            <Text accessibilityRole="header" dynamicTypeRamp="title2" style={styles.sectionTitle}>为你推荐</Text>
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
  brand: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  recordingsButton: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  brandName: { ...Typography.largeTitle, color: '#0A0A0A' },
  caption: { ...Typography.subhead, marginTop: 6, color: '#616161' },
  hero: { padding: 22, borderRadius: 28, marginBottom: 30 },
  heroTitle: { ...Typography.title1, color: '#0A0A0A' },
  heroDescription: { ...Typography.subhead, color: '#616161', marginTop: 9 },
  wave: { flexDirection: 'row', height: 76, alignItems: 'center', justifyContent: 'space-between', marginTop: 12, gap: 4 },
  waveBar: { width: 4, borderRadius: 3 },
  sectionHeader: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 12 },
  sectionTitle: { ...Typography.title2, color: '#0A0A0A' },
  filters: { flexDirection: 'row', flexWrap: 'wrap', maxWidth: '100%', gap: 8 },
  filter: { minHeight: 44, borderRadius: 22, paddingHorizontal: 12, paddingVertical: 8, justifyContent: 'center' },
  selectedFilter: { backgroundColor: '#E6F1FF' },
  filterLabel: { ...Typography.footnoteEmphasized, color: '#404040', textAlign: 'center' },
  selectedFilterLabel: { color: '#005CB8' },
  topicSeparator: { height: 12 },
  recordAction: { width: '100%', marginTop: 8 },
  recordButton: { minHeight: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, paddingHorizontal: 22, paddingVertical: 14, borderRadius: 18 },
  recordLabel: { ...Typography.headline, color: '#FFFFFF' },
});
