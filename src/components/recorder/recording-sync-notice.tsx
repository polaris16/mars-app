import { Text } from 'react-native';

import { Button, ButtonText } from '@/components/ui/gluestack/button';
import { Typography } from '@/constants/typography';
import { createStyles } from '@/hooks/use-theme';
import type { RecordingSnapshot } from '@/services/recording-queue';

type RecordingSyncNoticeProps = {
  snapshot: Pick<RecordingSnapshot, 'needsLogin' | 'offline'>;
  loadFailed: boolean;
  onRetry: () => void;
};

/** 录音页标题下方和录音列表页顶部的同步提示，一次只显示一条，正常时不占位。 */
export function RecordingSyncNotice({ snapshot, loadFailed, onRetry }: RecordingSyncNoticeProps) {
  const styles = useStyles();
  if (snapshot.needsLogin) {
    return <Text dynamicTypeRamp="footnote" style={styles.error}>登录已过期，请重新登录后继续同步。</Text>;
  }
  if (snapshot.offline) {
    return <Text dynamicTypeRamp="footnote" style={styles.note}>当前离线，录音会保存在本机，联网后自动同步。</Text>;
  }
  if (!loadFailed) return null;
  return (
    <Button variant="link" size="sm" onPress={onRetry} style={styles.retry}>
      <ButtonText style={styles.retryText}>未能加载云端录音，点按重试</ButtonText>
    </Button>
  );
}

const useStyles = createStyles(palette => ({
  error: { ...Typography.footnote, color: palette.destructive, marginTop: 6 },
  note: { ...Typography.footnote, color: palette.mutedForeground },
  retry: { alignSelf: 'flex-start', justifyContent: 'flex-start' },
  retryText: { color: palette.selection, textAlign: 'left' },
}));
