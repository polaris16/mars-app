import type { LucideIcon } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';

import { DIMMED_OPACITY, DISABLED_OPACITY } from '@/constants/interaction';
import { MonospaceFont, Typography } from '@/constants/typography';
import { createStyles, usePalette } from '@/hooks/use-theme';

type StorageCardProps = {
  title: string;
  icon: LucideIcon;
  iconSize?: number;
  storageKey: string;
  exists: boolean;
  children: ReactNode;
  actions: ReactNode;
};

export function StorageCard({
  title, icon: Icon, iconSize = 20, storageKey, exists, children, actions,
}: StorageCardProps) {
  const styles = useStyles();
  const palette = usePalette();
  return (
    <View style={styles.section}>
      <View style={styles.sectionHeader}>
        <View style={styles.sectionHeading}>
          <Icon size={iconSize} color={palette.accent} strokeWidth={2} accessible={false} />
          <Text dynamicTypeRamp="headline" style={styles.sectionHeadingLabel}>{title}</Text>
        </View>
        <View style={styles.tag}>
          <Text dynamicTypeRamp="caption1" style={[styles.tagLabel, exists && styles.tagLabelStored]}>
            {exists ? '已存储' : '不存在'}
          </Text>
        </View>
      </View>
      <View style={styles.card}>
        <Text dynamicTypeRamp="caption1" style={styles.storageKey}>{storageKey}</Text>
        {children}
        <View style={styles.actions}>{actions}</View>
      </View>
    </View>
  );
}

export function StorageInfoRow({ label, value }: { label: string; value: string }) {
  const styles = useStyles();
  return (
    <View style={styles.infoRow}>
      <Text dynamicTypeRamp="subheadline" style={styles.infoLabel}>{label}</Text>
      <Text dynamicTypeRamp="subheadline" style={styles.infoValue}>{value}</Text>
    </View>
  );
}

type StorageActionProps = {
  title: string;
  icon: LucideIcon;
  onPress: () => void;
  danger?: boolean;
  disabled?: boolean;
};

export function StorageAction({ title, icon: Icon, onPress, danger, disabled }: StorageActionProps) {
  const styles = useStyles();
  const palette = usePalette();
  return (
    <Pressable
      accessibilityRole="button"
      style={({ pressed }) => [styles.actionButton, pressed && styles.actionButtonPressed]}
      onPress={onPress}
      disabled={disabled}
    >
      <Icon size={16} color={danger ? palette.destructive : palette.accent} strokeWidth={2} accessible={false} />
      <Text dynamicTypeRamp="subheadline" style={[styles.actionLabel, danger && styles.actionLabelDanger, disabled && styles.actionLabelDisabled]}>
        {title}
      </Text>
    </Pressable>
  );
}

const useStyles = createStyles(palette => ({
  section: { marginBottom: 24 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  sectionHeading: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  sectionHeadingLabel: { ...Typography.headline, color: palette.foreground },
  tag: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 6, backgroundColor: palette.muted },
  tagLabel: { ...Typography.caption1Emphasized, color: palette.mutedForeground },
  tagLabelStored: { color: palette.success },
  infoRow: { minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: 1, borderBottomColor: palette.border },
  infoLabel: { ...Typography.subhead, color: palette.mutedForeground },
  infoValue: { ...Typography.subheadEmphasized, maxWidth: '65%', textAlign: 'right', color: palette.subtleForeground },
  card: { padding: 16, borderRadius: 12, backgroundColor: palette.surface },
  storageKey: { ...Typography.caption1, marginBottom: 12, fontFamily: MonospaceFont, color: palette.mutedForeground },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', marginTop: 12, paddingTop: 8, borderTopWidth: 1, borderTopColor: palette.border },
  actionButton: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8 },
  actionButtonPressed: { opacity: DIMMED_OPACITY, backgroundColor: palette.muted },
  actionLabel: { ...Typography.subheadEmphasized, color: palette.selection },
  actionLabelDanger: { color: palette.destructive },
  actionLabelDisabled: { opacity: DISABLED_OPACITY },
}));
