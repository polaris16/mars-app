import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import type { ComponentProps } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { ContentPressable } from '@/components/content-surface';
import { Palette } from '@/constants/colors';
import type { FamilyPrompt } from '@/constants/home-family-prompts';
import { Typography } from '@/constants/typography';
import type { TopicItem } from '@/types/topic';

type TopicIcon = ComponentProps<typeof Ionicons>['name'];

const icons: Partial<Record<string, TopicIcon>> = {
  headphones: 'headset-outline',
  sun: 'sunny-outline',
  cpu: 'hardware-chip-outline',
  briefcase: 'briefcase-outline',
  smile: 'happy-outline',
  'book-open': 'book-outline',
  单曲循环: 'musical-notes-outline',
  生活碎片: 'sunny-outline',
  科技发现: 'hardware-chip-outline',
  工作回忆: 'briefcase-outline',
  解压吐槽: 'happy-outline',
  深度阅读: 'book-outline',
  旧城旧貌: 'business-outline',
};

function formatParticipantCount(count: number) {
  if (!Number.isFinite(count)) return '0 人聊';
  if (count >= 10000) return `${(count / 10000).toFixed(1).replace(/\.0$/, '')} 万人聊`;
  if (count >= 1000) return `${(count / 1000).toFixed(1).replace(/\.0$/, '')} 千人聊`;
  return `${count} 人聊`;
}

export function FamilyTopicCard({ prompt, stacked, onRecord }: { prompt: FamilyPrompt; stacked: boolean; onRecord: () => void }) {
  return (
    <ContentPressable
      accessibilityLabel={`家人点题示例，${prompt.title}，${prompt.author}，${prompt.prompt}，${prompt.imageDescription}`}
      accessibilityHint="打开录音页面"
      onPress={onRecord}
      surfaceStyle={[styles.card, stacked && styles.stacked]}
    >
      <Image
        source={prompt.image}
        contentFit="cover"
        style={[styles.photo, stacked && styles.widePhoto]}
        accessible={false}
      />
      <View style={styles.cardContent}>
        <View style={styles.metadata}>
          <Text dynamicTypeRamp="caption1" style={styles.tag}>家人点题 · 示例</Text>
          <Text dynamicTypeRamp="caption1" style={styles.caption}>{prompt.author}</Text>
        </View>
        <Text dynamicTypeRamp="headline" style={styles.title}>{prompt.title}</Text>
        <Text dynamicTypeRamp="subheadline" style={styles.description}>{prompt.prompt}</Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color={Palette.mutedForeground} accessible={false} style={stacked && styles.stackedChevron} />
    </ContentPressable>
  );
}

export function InspirationTopicCard({ topic, stacked, onRecord }: { topic: TopicItem; stacked: boolean; onRecord: () => void }) {
  const icon = icons[topic.icon_key] ?? icons[topic.title] ?? 'chatbubble-ellipses-outline';
  const description = topic.summary || topic.prompt;
  const participants = formatParticipantCount(topic.participant_count);

  return (
    <ContentPressable
      accessibilityLabel={[topic.title, description, participants].filter(Boolean).join('，')}
      accessibilityHint="打开录音页面"
      onPress={onRecord}
      surfaceStyle={[styles.card, stacked && styles.stacked]}
    >
      <View style={styles.topicIcon}>
        <Ionicons name={icon} size={23} color={Palette.foreground} accessible={false} />
      </View>
      <View style={styles.cardContent}>
        <View style={styles.metadata}>
          <Text dynamicTypeRamp="headline" style={styles.title}>{topic.title}</Text>
          <Text dynamicTypeRamp="caption1" style={styles.tag}>灵感</Text>
        </View>
        {description ? <Text dynamicTypeRamp="subheadline" style={styles.description}>{description}</Text> : null}
        <Text dynamicTypeRamp="caption1" style={styles.caption}>{participants}</Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color={Palette.mutedForeground} accessible={false} style={stacked && styles.stackedChevron} />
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
  tag: { ...Typography.caption1Emphasized, color: Palette.mutedForeground, backgroundColor: Palette.muted, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 12, flexShrink: 1 },
  title: { ...Typography.headline, color: Palette.foreground, flexShrink: 1 },
  description: { ...Typography.subhead, color: Palette.mutedForeground },
  caption: { ...Typography.caption1, color: Palette.mutedForeground, flexShrink: 1 },
  topicIcon: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 14, backgroundColor: Palette.muted },
  stackedChevron: { alignSelf: 'flex-end' },
});
