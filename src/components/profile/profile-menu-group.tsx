import { ChevronRight, type LucideIcon } from 'lucide-react-native';
import { Pressable, Text, View, useWindowDimensions } from 'react-native';

import { ContentSurface } from '@/components/ui/common/content-surface';
import { Divider } from '@/components/ui/gluestack/divider';
import { Typography } from '@/constants/typography';
import { createStyles, usePalette } from '@/hooks/use-theme';

type ProfileMenuItem = {
  label: string;
  detail?: string;
  icon: LucideIcon;
  onPress?: () => void;
};

export function ProfileMenuGroup({ items }: { items: readonly ProfileMenuItem[] }) {
  const styles = useStyles();
  const palette = usePalette();
  const { fontScale } = useWindowDimensions();
  const iconSize = Math.round(22 * Math.max(1, Math.min(fontScale, 1.5)));

  return (
    <ContentSurface style={styles.group}>
      {items.map(({ label, detail, icon: Icon, onPress }, index) => (
        <Pressable
          key={label}
          accessibilityRole="button"
          accessibilityLabel={detail ? `${label}，${detail}` : label}
          disabled={!onPress}
          onPress={onPress}
          style={({ pressed }) => [styles.row, pressed && styles.pressed]}
        >
          <View style={styles.icon}>
            <Icon size={iconSize} color={palette.accent} strokeWidth={2} aria-hidden />
          </View>
          <View style={styles.body}>
            {index > 0 && <Divider />}
            <View style={styles.line}>
              <View style={styles.labels}>
                <Text dynamicTypeRamp="body" style={styles.label}>{label}</Text>
                {detail && <Text dynamicTypeRamp="body" style={styles.detail}>{detail}</Text>}
              </View>
              {onPress && <ChevronRight size={17} strokeWidth={2} color={palette.mutedForeground} aria-hidden />}
            </View>
          </View>
        </Pressable>
      ))}
    </ContentSurface>
  );
}

const useStyles = createStyles(palette => ({
  group: { borderRadius: 26, borderCurve: 'continuous', overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, gap: 12 },
  pressed: { backgroundColor: palette.fill },
  icon: { width: 40, height: 40, borderRadius: 12, backgroundColor: palette.accentSubtle, alignItems: 'center', justifyContent: 'center' },
  body: { flex: 1, minWidth: 0 },
  line: { flexDirection: 'row', alignItems: 'center', minHeight: 56, paddingVertical: 12, gap: 8 },
  labels: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 12, rowGap: 2 },
  label: { ...Typography.body, color: palette.foreground, maxWidth: '100%' },
  detail: { ...Typography.body, color: palette.mutedForeground, maxWidth: '100%' },
}));
