import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { ContentPressable } from '@/components/content-surface';
import { Palette } from '@/constants/colors';
import { Typography } from '@/constants/typography';
import type { TopicItem } from '@/types/topic';

function formatParticipantCount(count: number) {
  if (!Number.isFinite(count)) return '0 人聊';
  if (count >= 10000) return `${(count / 10000).toFixed(1).replace(/\.0$/, '')} 万人聊`;
  if (count >= 1000) return `${(count / 1000).toFixed(1).replace(/\.0$/, '')} 千人聊`;
  return `${count} 人聊`;
}
const resized = (url: string) => `${url}?x-oss-process=image/resize,w_1080/quality,q_80`;

export function FamilyTopicCard({ topic, stacked, opening, onRecord }: {
  topic: TopicItem;
  stacked: boolean;
  opening: boolean;
  onRecord: () => void;
}) {
  const description = topic.summary || topic.prompt;

  return (
    <ContentPressable
      accessibilityLabel={`家人点题，${topic.title}，${description}`}
      accessibilityHint="打开录音页面"
      accessibilityState={{ busy: opening }}
      onPress={onRecord}
      surfaceStyle={[styles.card, stacked && styles.stacked]}
    >
      {topic.icon_key ? (
        <Image
          source={resized(topic.icon_key)}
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
        {description ? <Text dynamicTypeRamp="subheadline" style={styles.description}>{description}</Text> : null}
        <Text dynamicTypeRamp="caption1" style={styles.caption}>{formatParticipantCount(topic.participant_count)}</Text>
      </View>
      {opening
        ? <ActivityIndicator size="small" color={Palette.mutedForeground} style={stacked && styles.stackedChevron} />
        : <Ionicons name="chevron-forward" size={18} color={Palette.mutedForeground} accessible={false} style={stacked && styles.stackedChevron} />}
    </ContentPressable>
  );
}

export function InspirationTopicCard({ topic, stacked, opening, onRecord }: {
  topic: TopicItem;
  stacked: boolean;
  opening: boolean;
  onRecord: () => void;
}) {
  const description = topic.summary || topic.prompt;
  const participants = formatParticipantCount(topic.participant_count);

  return (
    <ContentPressable
      accessibilityLabel={[topic.title, description, participants].filter(Boolean).join('，')}
      accessibilityHint="打开录音页面"
      accessibilityState={{ busy: opening }}
      onPress={onRecord}
      surfaceStyle={[styles.card, stacked && styles.stacked]}
    >
      {topic.icon_key ? (
        <Image
          source={resized(topic.icon_key)}
          contentFit="cover"
          style={[styles.photo, stacked && styles.widePhoto]}
          accessible={false}
        />
      ) : null}
      <View style={styles.cardContent}>
        <View style={styles.metadata}>
          <Text dynamicTypeRamp="headline" style={styles.title}>{topic.title}</Text>
          <Text dynamicTypeRamp="caption1" style={[styles.tag, styles.inspirationTag]}>灵感</Text>
        </View>
        {description ? <Text dynamicTypeRamp="subheadline" style={styles.description}>{description}</Text> : null}
        <Text dynamicTypeRamp="caption1" style={styles.caption}>{participants}</Text>
      </View>
      {opening
        ? <ActivityIndicator size="small" color={Palette.mutedForeground} style={stacked && styles.stackedChevron} />
        : <Ionicons name="chevron-forward" size={18} color={Palette.mutedForeground} accessible={false} style={stacked && styles.stackedChevron} />}
    </ContentPressable>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 22, padding: 16, flexDirection: 'row', alignItems: 'center', gap: 12 },
  stacked: { flexDirection: 'column', alignItems: 'stretch' },
  photo: { width: 88, height: 88, borderRadius: 14, backgroundColor: Palette.muted },
  widePhoto: { width: '100%', height: 144 },
  cardContent: { flex: 1, minWidth: 0, gap: 5 },
  metadata: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
  tag: { ...Typography.caption1Emphasized, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 12, flexShrink: 1, overflow: 'hidden' },
  familyTag: { color: Palette.warm, backgroundColor: Palette.warmSurface },
  inspirationTag: { color: Palette.selection, backgroundColor: Palette.selectionSurface },
  title: { ...Typography.headline, color: Palette.foreground, flexShrink: 1 },
  description: { ...Typography.subhead, color: Palette.mutedForeground },
  caption: { ...Typography.caption1, color: Palette.mutedForeground, flexShrink: 1 },
  stackedChevron: { alignSelf: 'flex-end' },
});
