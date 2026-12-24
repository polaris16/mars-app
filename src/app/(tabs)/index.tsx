import { router } from 'expo-router';
import { Building2, List, Users } from 'lucide-react-native';
import { useCallback, type ReactElement } from 'react';
import { FlatList, RefreshControl, ScrollView, Text, View, useWindowDimensions, type ListRenderItemInfo } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { HomeHeroCard } from '@/components/home/home-hero-card';
import { HomeTopicCard } from '@/components/home/home-topic-cards';
import { GlassEmptyTab } from '@/components/ui/common/glass-empty-tab';
import { GlassPressable, GlassScreen } from '@/components/ui/common/glass-surface';
import { ListLoadingFooter, ScreenLoading } from '@/components/ui/common/screen-loading';
import { Button, ButtonText } from '@/components/ui/gluestack/button';
import { Typography } from '@/constants/typography';
import { topicLabels, type TopicFilter } from '@/features/home/topic-feed';
import { useRecommendedTopics } from '@/features/home/use-recommended-topics';
import { homeRecordingParams } from '@/features/recorder/recording-model';
import { createStyles, usePalette } from '@/hooks/use-theme';
import { useAuth } from '@/store/AuthContext';
import type { TopicItem } from '@/types/topic';

const filters: readonly TopicFilter[] = ['all', 'family', 'inspiration'];

function topicKey(topic: TopicItem) {
  return String(topic.topic_id);
}

function openRecorder(topic?: TopicItem) {
  router.push({ pathname: '/recorder', params: homeRecordingParams(topic) });
}

export default function HomeScreen() {
  const { initialized, token, user } = useAuth();
  if (!initialized || !token || !user) return <ScreenLoading />;
  if (user.identity === 'junior') {
    return <GlassEmptyTab title="首页" subtitle="晚辈" icon={Users} message="这里还没有内容" />;
  }
  if (user.identity === 'enterprise') {
    return <GlassEmptyTab title="首页" subtitle="企业用户" icon={Building2} message="这里还没有内容" />;
  }
  return <TopicHome key={user.id} />;
}

function TopicHome() {
  const styles = useStyles();
  const palette = usePalette();
  const insets = useSafeAreaInsets();
  const { width, fontScale } = useWindowDimensions();
  const stacked = fontScale >= 1.5 || width - insets.left - insets.right < 360;
  const { filter, topics, status, hasMore, selectFilter, refresh, reload, loadMore } = useRecommendedTopics();
  const canLoadMore = topics.length > 0 && hasMore && status === 'idle';

  const renderTopic = useCallback(({ item }: ListRenderItemInfo<TopicItem>) => (
    <HomeTopicCard topic={item} stacked={stacked} onRecord={openRecorder} />
  ), [stacked]);

  let empty: ReactElement | undefined;
  if (topics.length === 0 && (status === 'loading' || status === 'loadingMore')) {
    empty = <ScreenLoading label="正在加载话题" />;
  } else if (topics.length === 0 && status === 'idle') {
    const subject = filter === 'all' ? '推荐话题' : topicLabels[filter];
    empty = (
      <View style={styles.emptyState}>
        <Text dynamicTypeRamp="body" style={styles.emptyLabel}>
          {hasMore ? `还没找到${subject}` : `暂无${subject}`}
        </Text>
        <Button variant="link" size="sm" onPress={hasMore ? loadMore : reload}>
          <ButtonText>{hasMore ? '继续查找' : '重新加载'}</ButtonText>
        </Button>
      </View>
    );
  }

  let footer: ReactElement | undefined;
  if (topics.length > 0 && status === 'loadingMore') {
    footer = <ListLoadingFooter label="正在加载更多话题" />;
  } else if (canLoadMore) {
    footer = (
      <Button variant="link" size="sm" onPress={loadMore}>
        <ButtonText>加载更多话题</ButtonText>
      </Button>
    );
  }

  return (
    <GlassScreen>
      <SafeAreaView style={styles.fill} edges={['top', 'left', 'right']}>
        <FlatList
          data={topics}
          keyExtractor={topicKey}
          renderItem={renderTopic}
          ListHeaderComponent={<HomeHeader filter={filter} onSelect={selectFilter} />}
          ItemSeparatorComponent={TopicSeparator}
          ListEmptyComponent={empty}
          ListFooterComponent={footer}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[styles.content, { paddingBottom: 110 + insets.bottom }]}
          refreshControl={
            <RefreshControl
              refreshing={status === 'refreshing'}
              onRefresh={refresh}
              tintColor={palette.mutedForeground}
              colors={[palette.primary]}
            />
          }
          onEndReached={canLoadMore ? loadMore : undefined}
          onEndReachedThreshold={0.2}
        />
      </SafeAreaView>
    </GlassScreen>
  );
}

function HomeHeader({ filter, onSelect }: {
  filter: TopicFilter;
  onSelect: (filter: TopicFilter) => void;
}) {
  const styles = useStyles();
  const palette = usePalette();
  return (
    <>
      <View style={styles.header}>
        <View style={styles.titleCopy}>
          <Text accessibilityRole="header" dynamicTypeRamp="largeTitle" style={styles.title}>美刻</Text>
          <Text dynamicTypeRamp="subheadline" style={styles.caption}>此刻，即美好</Text>
        </View>
        <GlassPressable
          accessibilityLabel="录音列表"
          onPress={() => router.push('/recorder/list')}
          surfaceStyle={styles.recordingsButton}
        >
          <List size={20} color={palette.subtleForeground} accessible={false} />
        </GlassPressable>
      </View>

      <HomeHeroCard onRecord={() => openRecorder()} />

      <Text accessibilityRole="header" dynamicTypeRamp="title2" style={styles.sectionTitle}>推荐话题</Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.filterScroll}
        contentContainerStyle={styles.filters}
      >
        {filters.map(id => {
          const selected = filter === id;
          return (
            <Button
              key={id}
              action={selected ? 'primary' : 'surface'}
              size="sm"
              accessibilityState={{ selected }}
              onPress={() => onSelect(id)}
              style={styles.filter}
            >
              <ButtonText style={selected ? undefined : styles.filterLabel}>{topicLabels[id]}</ButtonText>
            </Button>
          );
        })}
      </ScrollView>
    </>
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
  titleCopy: { flex: 1, minWidth: 0, gap: 6 },
  recordingsButton: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  title: { ...Typography.largeTitle, color: palette.foreground },
  caption: { ...Typography.subhead, color: palette.mutedForeground },
  sectionTitle: { ...Typography.title2, color: palette.foreground, marginBottom: 12 },
  // Cancels the 20pt list padding so chips scroll to the content edge.
  filterScroll: { marginHorizontal: -20, marginBottom: 12 },
  filters: { flexDirection: 'row', gap: 8, paddingHorizontal: 20 },
  filter: { paddingVertical: 8 },
  filterLabel: { color: palette.subtleForeground },
  topicSeparator: { height: 12 },
  emptyState: { alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 64 },
  emptyLabel: { ...Typography.body, color: palette.mutedForeground, textAlign: 'center' },
}));
