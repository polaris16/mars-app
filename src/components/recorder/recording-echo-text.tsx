import { useEffect, useState } from 'react';
import { AccessibilityInfo, Text } from 'react-native';

import { Typography } from '@/constants/typography';
import { createStyles } from '@/hooks/use-theme';

const TYPING_INTERVAL_MS = 60;

/**
 * 录音页中间的文字，像打字机一样逐字打出。系统开启「减少动态效果」时也照常播放。
 * 还没打出的部分先隐藏占位，打字时不会重新换行，居中的文字也不会移动。
 */
export function RecordingEchoText({ text }: { text: string }) {
  const styles = useStyles();
  const characters = Array.from(text);
  const [typed, setTyped] = useState(0);
  const typing = typed < characters.length;

  useEffect(() => {
    if (!typing) return;
    const timer = setInterval(() => setTyped(count => count + 1), TYPING_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [typing]);

  // 只播报一次完整内容。用 accessibilityLiveRegion 的话，每打一个字都会重新播报。
  useEffect(() => {
    AccessibilityInfo.announceForAccessibility(text);
  }, [text]);

  return (
    <Text dynamicTypeRamp="body" style={styles.text}>
      {characters.slice(0, typed).join('')}
      <Text style={styles.untyped}>{characters.slice(typed).join('')}</Text>
    </Text>
  );
}

const useStyles = createStyles(palette => ({
  text: { ...Typography.body, color: palette.foreground },
  // 不能用 transparent：Android 把它当作没有设置颜色，会直接显示出来。
  untyped: { opacity: 0 },
}));
