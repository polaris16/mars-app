import { ActivityIndicator, View } from 'react-native';

import { createStyles, usePalette } from '@/hooks/use-theme';

/** Centered spinner for the content under a page's navigation. */
export function ScreenLoading({ label = '正在加载' }: { label?: string }) {
  const styles = useStyles();
  const palette = usePalette();
  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel={label} style={styles.loading}>
      <ActivityIndicator size="large" color={palette.mutedForeground} accessible={false} />
    </View>
  );
}

/** Small spinner at the end of a list while the next page is loading. */
export function ListLoadingFooter({ label = '正在加载更多' }: { label?: string }) {
  const styles = useStyles();
  const palette = usePalette();
  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel={label} style={styles.footer}>
      <ActivityIndicator size="small" color={palette.mutedForeground} accessible={false} />
    </View>
  );
}

const useStyles = createStyles(() => ({
  loading: { flex: 1, minHeight: 240, alignItems: 'center', justifyContent: 'center' },
  footer: { minHeight: 44, alignItems: 'center', justifyContent: 'center', paddingVertical: 16 },
}));
