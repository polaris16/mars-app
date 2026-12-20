import { ChevronRight } from 'lucide-react-native';
import { Image } from 'expo-image';
import { Text, View } from 'react-native';

import { ContentPressable } from '@/components/ui/common/content-surface';
import { createStyles, usePalette } from '@/hooks/use-theme';
import { Typography } from '@/constants/typography';
import type { TopicItem } from '@/types/topic';

function formatParticipantCount(count: number) {
  if (!Number.isFinite(count)) return '0 人聊';
  if (count >= 10000) return `${(count / 10000).toFixed(1).replace(/\.0$/, '')} 万人聊`;
  if (count >= 1000) return `${(count / 1000).toFixed(1).replace(/\.0$/, '')} 千人聊`;
  return `${count} 人聊`;
}
const resized = (url: string) => `${url}?x-oss-process=image/resize,w_1080/quality,q_80`;

export function FamilyTopicCard({ topic, stacked, onRecord }: {
  topic: TopicItem;
  stacked: boolean;
  onRecord: () => void;
}) {
  const styles = useStyles();
  const palette = usePalette();
  const description = topic.summary || topic.prompt;

  return (
    <ContentPressable
      accessibilityLabel={`家人点题，${topic.title}，${description}`}
      accessibilityHint="打开录音页面"
      onPress={onRecord}
      surfaceStyle={[styles.card, stacked && styles.stacked]}
    >
      {topic.preview_url ? (
        <Image
          source={topic.preview_url }
          contentFit="cover"
          style={[styles.photo, stacked && styles.widePhoto]}
          accessible={false}
        />
      ) : null}
      <View style={styles.cardContent}>
        <View style={styles.metadata}>
          <Text dynamicTypeRamp="caption1" style={[styles.tag, styles.familyTag]}>家人点题</Text>
        </View>
        <Text dynamicTypeRamp="headline" style={styles.title}>{topic.title}</Text>
        {description ? <Text dynamicTypeRamp="subheadline" numberOfLines={2} ellipsizeMode="tail" style={styles.description}>{description}</Text> : null}
      </View>
      <ChevronRight size={18} color={palette.mutedForeground} strokeWidth={2} accessible={false} style={stacked && styles.stackedChevron} />
    </ContentPressable>
  );
}

export function InspirationTopicCard({ topic, stacked, onRecord }: {
  topic: TopicItem;
  stacked: boolean;
  onRecord: () => void;
}) {
  const styles = useStyles();
  const palette = usePalette();
  const description = topic.summary || topic.prompt;
  const participants = formatParticipantCount(topic.participant_count);

  return (
    <ContentPressable
      accessibilityLabel={['灵感话题', topic.title, description, participants].filter(Boolean).join('，')}
      accessibilityHint="打开录音页面"
      onPress={onRecord}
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
      <View style={styles.cardContent}>
        <View style={styles.metadata}>
          <Text dynamicTypeRamp="headline" style={styles.title}>{topic.title}</Text>
          <Text dynamicTypeRamp="caption1" style={[styles.tag, styles.inspirationTag]}>灵感话题</Text>
        </View>
        {description ? <Text dynamicTypeRamp="subheadline" numberOfLines={2} ellipsizeMode="tail" style={styles.description}>{description}</Text> : null}
        <Text dynamicTypeRamp="caption1" style={styles.caption}>{participants}</Text>
      </View>
      <ChevronRight size={18} color={palette.mutedForeground} strokeWidth={2} accessible={false} style={stacked && styles.stackedChevron} />
    </ContentPressable>
  );
}

const useStyles = createStyles(palette => ({
  card: { borderRadius: 22, padding: 16, flexDirection: 'row', alignItems: 'center', gap: 12 },
  stacked: { flexDirection: 'column', alignItems: 'stretch' },
  photo: { width: 88, height: 88, borderRadius: 14, backgroundColor: palette.muted },
  widePhoto: { width: '100%', height: 144 },
  cardContent: { flex: 1, minWidth: 0, gap: 5 },
  metadata: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
  tag: { ...Typography.caption1Emphasized, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 12, flexShrink: 1, overflow: 'hidden' },
  familyTag: { color: palette.warm, backgroundColor: palette.warmSurface },
  inspirationTag: { color: palette.selection, backgroundColor: palette.selectionSurface },
  title: { ...Typography.headline, color: palette.foreground, flexShrink: 1 },
  description: { ...Typography.subhead, color: palette.mutedForeground },
  caption: { ...Typography.caption1, color: palette.mutedForeground, flexShrink: 1 },
  stackedChevron: { alignSelf: 'flex-end' },
}));
