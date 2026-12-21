import { Image } from 'expo-image';
import { ChevronRight } from 'lucide-react-native';
import { Text, View } from 'react-native';

import { ContentPressable } from '@/components/ui/common/content-surface';
import { PillLabel } from '@/components/ui/common/pill-label';
import { Typography } from '@/constants/typography';
import { topicLabels } from '@/features/home/topic-feed';
import { createStyles, usePalette } from '@/hooks/use-theme';
import { homeTopicTagOf } from '@/services/topicService';
import type { TopicItem } from '@/types/topic';

function formatParticipantCount(count: number) {
  if (!Number.isFinite(count)) return '0 人聊';
  if (count >= 10000) return `${(count / 10000).toFixed(1).replace(/\.0$/, '')} 万人聊`;
  if (count >= 1000) return `${(count / 1000).toFixed(1).replace(/\.0$/, '')} 千人聊`;
  return `${count} 人聊`;
}

export function HomeTopicCard({ topic, stacked, onRecord }: {
  topic: TopicItem;
  stacked: boolean;
  onRecord: (topic: TopicItem) => void;
}) {
  const styles = useStyles();
  const palette = usePalette();
  const kind = homeTopicTagOf(topic);
  const family = kind === 'family';
  const label = topicLabels[kind];
  const description = topic.summary || topic.prompt;
  const participants = family ? null : formatParticipantCount(topic.participant_count);
  const title = <Text dynamicTypeRamp="headline" style={styles.title}>{topic.title}</Text>;

  return (
    <ContentPressable
      accessibilityLabel={[label, topic.title, description, participants].filter(Boolean).join('，')}
      accessibilityHint="打开录音页面"
      onPress={() => onRecord(topic)}
      surfaceStyle={[styles.card, stacked && styles.stacked]}
    >
      {topic.preview_url ? (
        <Image
          source={topic.preview_url}
          contentFit="cover"
          style={[styles.photo, stacked && styles.widePhoto]}
          accessible={false}
        />
      ) : null}
      <View style={[styles.cardContent, !stacked && styles.rowContent]}>
        <View style={styles.metadata}>
          {!family && title}
          <PillLabel tone={family ? 'warm' : 'selection'}>{label}</PillLabel>
        </View>
        {family && title}
        {description ? (
          <Text dynamicTypeRamp="subheadline" numberOfLines={2} ellipsizeMode="tail" style={styles.description}>
            {description}
          </Text>
        ) : null}
        {participants && <Text dynamicTypeRamp="caption1" style={styles.caption}>{participants}</Text>}
      </View>
      <ChevronRight
        size={18}
        color={palette.mutedForeground}
        accessible={false}
        style={stacked && styles.stackedChevron}
      />
    </ContentPressable>
  );
}

const useStyles = createStyles(palette => ({
  card: { borderRadius: 22, padding: 16, flexDirection: 'row', alignItems: 'center', gap: 12 },
  stacked: { flexDirection: 'column', alignItems: 'stretch' },
  photo: { width: 88, height: 88, borderRadius: 14, backgroundColor: palette.muted },
  widePhoto: { width: '100%', height: 144 },
  cardContent: { gap: 5 },
  rowContent: { flex: 1, minWidth: 0 },
  metadata: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
  title: { ...Typography.headline, color: palette.foreground, flexShrink: 1 },
  description: { ...Typography.subhead, color: palette.mutedForeground },
  caption: { ...Typography.caption1, color: palette.mutedForeground, flexShrink: 1 },
  stackedChevron: { alignSelf: 'flex-end' },
}));
