import { useRouter } from 'expo-router';
import { FileText } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { FLOATING_HEADER_MIN_HEIGHT, FloatingHeader } from '@/components/recorder/floating-header';
import { RecordingEmptyState } from '@/components/recorder/recording-empty-state';
import { RecordingHistoryCard } from '@/components/recorder/recording-history-card';
import { GlassSurface } from '@/components/ui/common/glass-surface';
import { ListLoadingFooter, ScreenLoading } from '@/components/ui/common/screen-loading';
import { Button, ButtonText } from '@/components/ui/gluestack/button';
import { DIMMED_OPACITY } from '@/constants/interaction';
import { Typography } from '@/constants/typography';
import { recordingHistoryParams } from '@/features/recorder/recording-model';
import { useRecordingQueue } from '@/features/recorder/recording-sync';
import { useRecordingHistory } from '@/features/recorder/use-recording-history';
import { createStyles, usePalette } from '@/hooks/use-theme';
import type { RecordingQueue } from '@/services/recording-queue';

const HISTORY_TABS = ['年', '月', '全部'] as const;
type HistoryTab = (typeof HISTORY_TABS)[number];

export default function RecordingListPage() {
  const queue = useRecordingQueue();
  if (!queue) return <ScreenLoading />;
  return <RecordingHistory key={queue.ownerId} queue={queue} />;
}

function RecordingHistory({ queue }: { queue: RecordingQueue }) {
  const {
    history, sections, offline, needsLogin, loadError, loadFailed, canLoad, loadingMore,
    reload, loadMore, topicTagFor,
  } = useRecordingHistory(queue);
  const styles = useStyles();
  const palette = usePalette();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const tabBottom = Math.max(insets.bottom, 12);
  const [headerHeight, setHeaderHeight] = useState(FLOATING_HEADER_MIN_HEIGHT);
  const [tabHeight, setTabHeight] = useState(54);
  const [activeTab, setActiveTab] = useState<HistoryTab>('全部');
  const [floating, setFloating] = useState(false);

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
          <Button variant="link" size="sm" style={styles.action} onPress={reload}>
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
            {section.items.map(recording => (
              <RecordingHistoryCard
                key={recording.key}
                recording={recording}
                topicTag={topicTagFor(recording.topicId)}
                onPress={() => router.push({ pathname: '/recorder', params: recordingHistoryParams(recording) })}
              />
            ))}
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
          if (layoutMeasurement.height + contentOffset.y >= contentSize.height - 80) loadMore();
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

const useStyles = createStyles(palette => ({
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
  pressed: { opacity: DIMMED_OPACITY },
  recordingMeta: { ...Typography.footnote, marginTop: 6, color: palette.mutedForeground },
  footerEnd: { ...Typography.caption1, paddingVertical: 16, textAlign: 'center', color: palette.mutedForeground },
  tabDock: { position: 'absolute', left: 16, right: 16, alignItems: 'center' },
  tabs: { width: '100%', maxWidth: 280, flexDirection: 'row', padding: 4, borderRadius: 9999 },
  tab: { flex: 1, minHeight: 44, paddingVertical: 8, alignItems: 'center', justifyContent: 'center', borderRadius: 9999 },
  selectedTab: { backgroundColor: palette.primary },
  tabLabel: { ...Typography.subheadEmphasized, textAlign: 'center', color: palette.subtleForeground },
  selectedTabLabel: { color: palette.primaryForeground },
}));
