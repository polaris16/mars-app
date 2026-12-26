import { Mic, Square } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { AccessibilityInfo, Text, View, useWindowDimensions } from 'react-native';

import { BottomSheet, BottomSheetScrollView } from '@/components/ui/common/bottom-sheet';
import { DarkButton } from '@/components/ui/common/dark-button';
import { Button, ButtonText } from '@/components/ui/gluestack/button';
import { Typography } from '@/constants/typography';
import { formatTime, LIMIT_WARNING_SECONDS, MAX_RECORDING_DURATION_MS, REST_WAVE } from '@/features/recorder/recording-model';
import type { RecordingPhase } from '@/features/recorder/use-recording-capture';
import { useAccessibility } from '@/hooks/use-accessibility';
import { createStyles } from '@/hooks/use-theme';

const LIMIT_SECONDS = MAX_RECORDING_DURATION_MS / 1000;
const LIMIT_MINUTES = LIMIT_SECONDS / 60;
const LIMIT_REACHED_LABEL = `已录满 ${LIMIT_MINUTES} 分钟`;
/** 波形区域高度。录音时最高的波形条接近占满，上下不留多余空白。 */
const WAVE_HEIGHT = 96;
const WAVE_SCALE = 2;

type RecordingPanelProps = {
  visible: boolean;
  phase: RecordingPhase;
  isRecording: boolean;
  saveError: string | null;
  seconds: number;
  onStop: () => void;
  onClose: () => void;
  onContinue: () => void;
};

export function RecordingPanel({
  visible, phase, isRecording, saveError, seconds, onStop, onClose, onContinue,
}: RecordingPanelProps) {
  const styles = useStyles();
  const { fontScale } = useWindowDimensions();
  // 收起动画结束之前，面板保持最后一次可见的内容。
  const [displayedPhase, setDisplayedPhase] = useState<Exclude<RecordingPhase, 'idle' | 'starting'>>('preparing');
  if (phase !== 'idle' && phase !== 'starting' && phase !== displayedPhase) {
    setDisplayedPhase(phase);
  }
  const elapsed = formatTime(seconds);
  const limitReached = displayedPhase === 'limitReached';
  const busy = displayedPhase === 'preparing' || displayedPhase === 'stopping' || displayedPhase === 'discarding';
  const secondsLeft = LIMIT_SECONDS - seconds;
  const nearLimit = isRecording && secondsLeft > 0 && secondsLeft <= LIMIT_WARNING_SECONDS;
  const stacked = fontScale >= 1.5;

  useEffect(() => {
    if (visible && limitReached) AccessibilityInfo.announceForAccessibility(LIMIT_REACHED_LABEL);
  }, [visible, limitReached]);

  useEffect(() => {
    if (visible && saveError) AccessibilityInfo.announceForAccessibility(saveError);
  }, [visible, saveError]);

  return (
    <BottomSheet
      visible={visible}
      closeDisabled={busy}
      onRequestClose={onClose}
      dismissOnBackdropPress={false}
      allowPanDownToClose={false}
      heightRatio={2 / 3}
    >
      <BottomSheetScrollView
        key={limitReached ? 'saved' : 'recording'}
        contentContainerStyle={limitReached ? styles.limitNotice : styles.panelBody}
        automaticallyAdjustContentInsets={false}
        bounces={false}
        overScrollMode="never"
      >
        {limitReached ? (
          <Text accessibilityRole="header" dynamicTypeRamp="title2" style={styles.limitTitle}>
            {LIMIT_REACHED_LABEL}
          </Text>
        ) : (
          <>
            <Text
              accessibilityLabel={`录音时长 ${elapsed}，最长 ${LIMIT_MINUTES} 分钟`}
              dynamicTypeRamp="largeTitle"
              style={[styles.elapsed, nearLimit && styles.elapsedNearLimit]}
            >
              {elapsed}
              <Text dynamicTypeRamp="title3" style={styles.elapsedLimit}>
                {`${stacked ? '\n最长 ' : ' / '}${formatTime(LIMIT_SECONDS)}`}
              </Text>
            </Text>
            <View style={styles.meter}>
              {saveError ? (
                <Text dynamicTypeRamp="footnote" style={styles.panelError}>{saveError}</Text>
              ) : (
                <RecordingWaveform isRecording={isRecording} />
              )}
            </View>
          </>
        )}
      </BottomSheetScrollView>

      {limitReached ? (
        <>
          <DarkButton size="large" label="继续" leadingIcon={Mic} onPress={onContinue} />
          <Button variant="link" size="md" onPress={onClose} style={styles.panelSecondary}>
            <ButtonText style={styles.panelSecondaryLabel}>完成</ButtonText>
          </Button>
        </>
      ) : (
        <DarkButton
          size="large"
          label="停止"
          leadingIcon={saveError ? undefined : Square}
          leadingIconFilled
          loading={displayedPhase === 'stopping'}
          disabled={busy}
          onPress={onStop}
        />
      )}
    </BottomSheet>
  );
}

function RecordingWaveform({ isRecording }: { isRecording: boolean }) {
  const styles = useStyles();
  const { reduceMotion } = useAccessibility();
  const [heights, setHeights] = useState(REST_WAVE);
  const animate = isRecording && !reduceMotion;

  useEffect(() => {
    if (!animate) return;
    const timer = setInterval(() => {
      setHeights(REST_WAVE.map(() => Math.floor(Math.random() * 40) + 8));
    }, 120);
    return () => clearInterval(timer);
  }, [animate]);

  return (
    <View accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.sheetWaveform}>
      {(animate ? heights : REST_WAVE).map((height, index) => (
        <View key={index} style={[styles.sheetWaveBar, !isRecording && styles.sheetWaveBarIdle, { height: height * WAVE_SCALE }]} />
      ))}
    </View>
  );
}

const useStyles = createStyles(palette => ({
  // 计时和波形作为一组，在关闭按钮与底部按钮之间垂直居中；放不下时照常滚动。
  panelBody: { flexGrow: 1, justifyContent: 'center', gap: 20 },
  meter: { minHeight: WAVE_HEIGHT, justifyContent: 'center' },
  panelError: { ...Typography.footnote, color: palette.destructive, textAlign: 'center' },
  elapsed: { ...Typography.largeTitle, fontVariant: ['tabular-nums'], color: palette.foreground, textAlign: 'center' },
  elapsedNearLimit: { color: palette.destructive },
  elapsedLimit: { ...Typography.title3, color: palette.mutedForeground },
  limitNotice: { flexGrow: 1, justifyContent: 'center' },
  limitTitle: { ...Typography.title2, color: palette.foreground, textAlign: 'center' },
  panelSecondary: { paddingVertical: 0 },
  panelSecondaryLabel: { color: palette.foreground },
  sheetWaveform: {
    height: WAVE_HEIGHT,
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 24,
  },
  sheetWaveBar: { width: 4, borderRadius: 4, backgroundColor: palette.accent },
  sheetWaveBarIdle: { backgroundColor: palette.accentMuted },
}));
