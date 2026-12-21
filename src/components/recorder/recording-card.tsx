import { Ellipsis, Pause, Play } from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';

import { ActionMenu, type ActionMenuItem } from '@/components/ui/common/action-menu';
import { PillLabel } from '@/components/ui/common/pill-label';
import { DIMMED_OPACITY, DISABLED_OPACITY } from '@/constants/interaction';
import { Typography } from '@/constants/typography';
import { fragmentSyncStatus } from '@/features/recorder/recording-model';
import { createStyles, usePalette } from '@/hooks/use-theme';
import type { RecordingItem } from '@/types/recording';

const SHARE_ACTION: ActionMenuItem = { id: 'share', title: '分享', systemImage: 'square.and.arrow.up' };
const DELETE_ACTION: ActionMenuItem = { id: 'delete', title: '删除', systemImage: 'trash', destructive: true };
const RETRY_ACTION: ActionMenuItem = { id: 'retry', title: '重新同步', systemImage: 'arrow.clockwise' };
const STATUS_LABELS = {
  uploading: '同步中',
  waiting: '待同步',
  paused: '同步暂停',
  failed: '同步失败',
  deleting: '删除中…',
} as const;

type RecordingCardProps = {
  item: RecordingItem;
  title: string;
  playing: boolean;
  deleting: boolean;
  onPlay: () => void;
  onShare: () => void;
  onDelete: () => void;
  onRetry: () => void;
};

export function RecordingCard({
  item, title, playing, deleting, onPlay, onShare, onDelete, onRetry,
}: RecordingCardProps) {
  const styles = useStyles();
  const palette = usePalette();
  const status = fragmentSyncStatus(item);
  const actions = [SHARE_ACTION];
  if (!item.uploadStatus && status !== 'uploading') actions.push(DELETE_ACTION);
  if (item.uploadStatus === 'failed' || item.uploadStatus === 'waiting') actions.unshift(RETRY_ACTION);
  const PlaybackIcon = playing ? Pause : Play;

  return (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <View style={styles.cardHeading}>
          <View style={styles.wrapRow}>
            <Text dynamicTypeRamp="headline" style={styles.cardTitle}>{title}</Text>
            <StatusBadge status={deleting ? 'deleting' : status} />
          </View>
          <View style={styles.wrapRow}>
            <Text dynamicTypeRamp="footnote" style={styles.metaText}>{item.time}</Text>
            <Text dynamicTypeRamp="footnote" style={styles.metaText}>•</Text>
            <Text dynamicTypeRamp="footnote" style={styles.metaDuration}>{item.duration}</Text>
          </View>
        </View>

        <ActionMenu
          title={title}
          actions={actions}
          onSelect={id => id === DELETE_ACTION.id ? onDelete() : id === RETRY_ACTION.id ? onRetry() : onShare()}
          disabled={deleting}
          accessibilityLabel={`${title}的更多操作`}
          style={[styles.moreButton, deleting && styles.disabledFade]}
        >
          <Ellipsis size={20} color={palette.subtleForeground} strokeWidth={2} accessible={false} />
        </ActionMenu>
      </View>

      {item.uploadError && (
        <Text dynamicTypeRamp="footnote" style={styles.syncError}>{item.uploadError}</Text>
      )}
      <View style={styles.playbackRow}>
        <Pressable
          onPress={onPlay}
          accessibilityRole="button"
          accessibilityLabel={playing ? '暂停播放' : '播放录音'}
          style={({ pressed }) => [styles.playButton, pressed && styles.pressedFade]}
        >
          <PlaybackIcon size={17} color={palette.subtleForeground} fill={palette.subtleForeground} strokeWidth={2} accessible={false} />
        </Pressable>
        <View style={styles.cardWaveform}>
          <View style={styles.waveform}>
            {item.waveform.map((height, index) => {
              const emphasized = index >= item.waveform.length / 3 && index < (item.waveform.length * 2) / 3;
              return (
                <View
                  key={index}
                  style={[styles.waveformBar, { height, backgroundColor: emphasized ? palette.accent : palette.accentMuted }]}
                />
              );
            })}
          </View>
        </View>
      </View>
    </View>
  );
}

function StatusBadge({ status }: { status: RecordingItem['uploadStatus'] | 'deleting' }) {
  const styles = useStyles();
  if (status === 'failed' || status === 'deleting') {
    return (
      <View style={[styles.dangerBadge, status === 'failed' && styles.failedBadge]}>
        <Text dynamicTypeRamp="caption1" style={styles.dangerLabel}>{STATUS_LABELS[status]}</Text>
      </View>
    );
  }

  // 同步完成后保留「同步中」的实际尺寸，避免标题和时间随标签消失而重新排版。
  const slot = status ?? 'uploading';
  return (
    <PillLabel tone={slot === 'uploading' ? 'selection' : 'warning'} invisible={!status}>
      {STATUS_LABELS[slot]}
    </PillLabel>
  );
}

const useStyles = createStyles(palette => ({
  card: { width: '100%', padding: 20, borderRadius: 24, backgroundColor: palette.surface },
  cardHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  cardHeading: { minWidth: 0, flex: 1, gap: 4 },
  wrapRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  cardTitle: { ...Typography.headline, flex: 1, color: palette.foreground },
  dangerBadge: {
    flexShrink: 0,
    borderRadius: 9999,
    borderWidth: 1,
    borderColor: 'transparent',
    backgroundColor: palette.destructiveSurface,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  failedBadge: { borderColor: palette.destructiveBorder },
  dangerLabel: { ...Typography.caption1Emphasized, color: palette.destructive },
  syncError: { ...Typography.footnote, color: palette.destructive, marginTop: 6 },
  metaText: { ...Typography.footnote, color: palette.mutedForeground },
  metaDuration: { ...Typography.footnoteEmphasized, color: palette.foreground },
  moreButton: { height: 44, width: 44, flexShrink: 0, alignItems: 'center', justifyContent: 'center', borderRadius: 9999 },
  playbackRow: {
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderTopWidth: 1,
    borderTopColor: palette.border,
    paddingTop: 12,
  },
  playButton: { height: 44, width: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 9999, backgroundColor: palette.muted },
  cardWaveform: { flex: 1, overflow: 'hidden' },
  waveform: { height: 24, width: '100%', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around', gap: 3, overflow: 'hidden' },
  waveformBar: { width: 2, borderRadius: 4 },
  pressedFade: { opacity: DIMMED_OPACITY },
  disabledFade: { opacity: DISABLED_OPACITY },
}));
