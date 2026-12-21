import { ChevronRight } from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';

import { ContentSurface } from '@/components/ui/common/content-surface';
import { PillLabel, type PillLabelProps } from '@/components/ui/common/pill-label';
import { DIMMED_OPACITY } from '@/constants/interaction';
import { Typography } from '@/constants/typography';
import { topicLabels } from '@/features/home/topic-feed';
import { formatHistoryTime } from '@/features/recorder/recording-history';
import { formatDuration, type RecordingHistoryRow } from '@/features/recorder/recording-model';
import { createStyles, usePalette } from '@/hooks/use-theme';
import type { HomeTopicTag } from '@/services/topicService';

const RECORDING_TAGS: Record<HomeTopicTag | 'free', { label: string; tone: PillLabelProps['tone'] }> = {
  family: { label: topicLabels.family, tone: 'warm' },
  inspiration: { label: topicLabels.inspiration, tone: 'selection' },
  free: { label: '说两句', tone: 'success' },
};

const MINI_WAVE_PATTERNS = [
  [6, 12, 15, 9, 13, 8, 5],
  [5, 10, 8, 14, 11, 13, 6],
  [7, 13, 10, 15, 8, 11, 5],
  [6, 9, 14, 11, 15, 7, 5],
] as const;

function wavePatternFor(row: RecordingHistoryRow) {
  let hash = Math.floor(row.duration / 1000);
  for (let i = 0; i < row.key.length; i++) {
    hash = (hash * 31 + row.key.charCodeAt(i)) | 0;
  }
  return MINI_WAVE_PATTERNS[Math.abs(hash) % MINI_WAVE_PATTERNS.length];
}

type Props = {
  recording: RecordingHistoryRow;
  topicTag?: HomeTopicTag;
  onPress: () => void;
};

export function RecordingHistoryCard({ recording, topicTag, onPress }: Props) {
  const styles = useStyles();
  const palette = usePalette();
  const tagKind = topicTag ?? 'free';
  const tag = RECORDING_TAGS[tagKind];
  const waveBarStyle = styles[`${tagKind}WaveBar`];
  const durationText = formatDuration(recording.duration);
  const count = `${recording.count} 段`;
  const images = recording.attachmentCount ? [`${recording.attachmentCount} 张图片`] : [];
  const metaText = [formatHistoryTime(recording.recordedAt), count, ...images].join(' · ');

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[tag.label, recording.title, count, `时长 ${durationText}`, ...images].join('，')}
      onPress={onPress}
      style={({ pressed }) => [styles.recordingItem, pressed && styles.pressed]}
    >
      <ContentSurface style={styles.recordingCard}>
        <View style={styles.cardHeader}>
          <PillLabel tone={tag.tone}>{tag.label}</PillLabel>
          <PillLabel tone="muted" tabularNums>{durationText}</PillLabel>
        </View>
        <Text dynamicTypeRamp="headline" style={styles.recordingTitle}>{recording.title}</Text>
        {recording.excerpt ? (
          <Text dynamicTypeRamp="subheadline" numberOfLines={2} ellipsizeMode="tail" style={styles.excerpt}>
            {recording.excerpt}
          </Text>
        ) : null}
        <View style={styles.cardFooter}>
          <Text dynamicTypeRamp="footnote" style={styles.footerMeta}>{metaText}</Text>
          <View style={styles.footerRight}>
            <View accessible={false} style={styles.miniWave}>
              {wavePatternFor(recording).map((height, index) => (
                <View key={index} style={[styles.miniWaveBar, waveBarStyle, { height }]} />
              ))}
            </View>
            <ChevronRight size={16} color={palette.mutedForeground} strokeWidth={2} accessible={false} />
          </View>
        </View>
      </ContentSurface>
    </Pressable>
  );
}

const useStyles = createStyles((palette, _featureColors, dark) => ({
  recordingItem: { marginBottom: 12 },
  pressed: { opacity: DIMMED_OPACITY },
  recordingCard: { padding: 18, borderRadius: 22, gap: 10 },
  cardHeader: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  recordingTitle: { ...Typography.headline, color: palette.foreground },
  excerpt: { ...Typography.subhead, color: palette.mutedForeground },
  cardFooter: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginTop: 2 },
  footerMeta: { ...Typography.footnote, color: palette.mutedForeground, flexShrink: 1 },
  footerRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  miniWave: { flexDirection: 'row', alignItems: 'center', gap: 2.5, height: 16 },
  miniWaveBar: { width: 2.5, borderRadius: 2 },
  familyWaveBar: { backgroundColor: `${palette.warm}${dark ? 'CC' : 'A8'}` },
  inspirationWaveBar: { backgroundColor: `${palette.accent}${dark ? 'CC' : 'B8'}` },
  freeWaveBar: { backgroundColor: `${palette.success}${dark ? 'CC' : 'A8'}` },
}));
