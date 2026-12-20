import { View } from 'react-native';

import { Spinner } from '@/components/ui/gluestack/spinner';
import { createStyles } from '@/hooks/use-theme';

/** Centered spinner for the content under a page's navigation. */
export function ScreenLoading({ label = '正在加载' }: { label?: string }) {
  const styles = useStyles();
  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel={label} style={styles.loading}>
      <Spinner size="large" accessible={false} />
    </View>
  );
}

/** Small spinner at the end of a list while the next page is loading. */
export function ListLoadingFooter({ label = '正在加载更多' }: { label?: string }) {
  const styles = useStyles();
  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel={label} style={styles.footer}>
      <Spinner size="small" accessible={false} />
    </View>
  );
}

const useStyles = createStyles(() => ({
  loading: { flex: 1, minHeight: 240, alignItems: 'center', justifyContent: 'center' },
  footer: { minHeight: 44, alignItems: 'center', justifyContent: 'center', paddingVertical: 16 },
}));
