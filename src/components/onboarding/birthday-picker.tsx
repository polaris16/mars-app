import { BottomSheet, BottomSheetScrollView } from '@/components/ui/common/bottom-sheet';
import { GlassPressable } from '@/components/ui/common/glass-surface';
import { DIMMED_OPACITY } from '@/constants/interaction';
import { Typography } from '@/constants/typography';
import { createStyles } from '@/hooks/use-theme';
import { formatDate, getBirthdayLimits, MIN_BIRTHDAY_YEAR } from '@/utils/profile-date';
import { useState } from 'react';
import { Pressable, ScrollView, Text, View, useWindowDimensions } from 'react-native';

const range = (start: number, end: number) => Array.from({ length: end - start + 1 }, (_, index) => start + index);

function initialDraft(value: Date | undefined, today: Date) {
  const initial = value && value >= new Date(MIN_BIRTHDAY_YEAR, 0, 1) && value <= today
    ? value
    : new Date(1998, 5, 15);
  return { year: initial.getFullYear(), month: initial.getMonth() + 1, day: initial.getDate() };
}

function DateColumn({ label, values, value, onChange }: {
  label: string;
  values: number[];
  value: number;
  onChange: (value: number) => void;
}) {
  const styles = useStyles();
  const { fontScale, height } = useWindowDimensions();
  const rowHeight = Math.max(44, Math.ceil(Typography.title3.lineHeight * fontScale + 16));
  const [initialIndex] = useState(() => Math.max(0, values.indexOf(value) - 2));
  return <View style={[styles.column, fontScale < 1.5 && styles.columnFill, { height: Math.min(rowHeight * 5 + 32, height * 0.45) }]}>
    <Text dynamicTypeRamp="footnote" style={styles.columnLabel}>{label}</Text>
    {/* Date options are bounded; avoid nesting a virtualized list inside the sheet. */}
    <ScrollView
      nestedScrollEnabled
      contentOffset={{ x: 0, y: initialIndex * rowHeight }}
      showsVerticalScrollIndicator={false}
    >
      {values.map(item => <Pressable
        key={item}
        accessibilityRole="radio"
        accessibilityLabel={`${item}${label}`}
        accessibilityState={{ checked: item === value }}
        onPress={() => onChange(item)}
        style={({ pressed }) => [styles.option, { height: rowHeight }, pressed && styles.optionPressed, item === value && styles.selectedOption]}
      >
        <Text dynamicTypeRamp="title3" style={[styles.optionText, item === value && styles.selectedText]}>{String(item).padStart(2, '0')}</Text>
      </Pressable>)}
    </ScrollView>
  </View>;
}

export function BirthdayPicker({ visible, value, onConfirm, onClose }: {
  visible: boolean;
  value?: Date;
  onConfirm: (date: Date) => void;
  onClose: () => void;
}) {
  const styles = useStyles();
  const { fontScale } = useWindowDimensions();
  const [today] = useState(() => new Date());
  const [draft, setDraft] = useState(() => initialDraft(value, today));
  const [wasVisible, setWasVisible] = useState(visible);

  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) setDraft(initialDraft(value, today));
  }

  const limits = getBirthdayLimits(draft.year, draft.month, today);

  function updateDate(part: 'year' | 'month' | 'day', nextValue: number) {
    setDraft(current => {
      const next = { ...current, [part]: nextValue };
      const { month, maxDay } = getBirthdayLimits(next.year, next.month, today);
      return { ...next, month, day: Math.min(next.day, maxDay) };
    });
  }

  const date = new Date(draft.year, draft.month - 1, draft.day);
  const confirmButton = (
    <GlassPressable
      accessibilityLabel="确定出生日期"
      onPress={() => onConfirm(date)}
      surfaceStyle={styles.confirmButton}
    >
      <Text dynamicTypeRamp="headline" style={styles.confirm}>确定</Text>
    </GlassPressable>
  );

  return (
    <BottomSheet
      visible={visible}
      title="出生日期"
      closeLabel="关闭出生日期选择器"
      headerRight={confirmButton}
      dismissOnBackdropPress
      onClose={onClose}
    >
      <BottomSheetScrollView nestedScrollEnabled>
        <Text dynamicTypeRamp="title3" accessibilityLiveRegion="polite" style={styles.preview}>{formatDate(date)}</Text>
        <View style={[styles.columns, fontScale >= 1.5 && styles.stackedColumns]}>
          <DateColumn label="年" values={range(MIN_BIRTHDAY_YEAR, today.getFullYear())} value={draft.year} onChange={next => updateDate('year', next)} />
          <DateColumn label="月" values={range(1, limits.maxMonth)} value={draft.month} onChange={next => updateDate('month', next)} />
          <DateColumn label="日" values={range(1, limits.maxDay)} value={draft.day} onChange={next => updateDate('day', next)} />
        </View>
      </BottomSheetScrollView>
    </BottomSheet>
  );
}

const useStyles = createStyles(palette => ({
  confirmButton: { minHeight: 44, paddingHorizontal: 14, borderRadius: 9999, alignItems: 'center', justifyContent: 'center' },
  confirm: { ...Typography.headline, color: palette.foreground },
  preview: { ...Typography.title3, marginBottom: 12, textAlign: 'center', color: palette.foreground },
  columns: { flexDirection: 'row', gap: 12, paddingBottom: 4 },
  stackedColumns: { flexDirection: 'column' },
  column: { minWidth: 0 },
  columnFill: { flex: 1 },
  columnLabel: { ...Typography.footnote, minHeight: 32, textAlign: 'center', color: palette.mutedForeground },
  option: { borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  optionPressed: { backgroundColor: palette.fill, opacity: DIMMED_OPACITY },
  selectedOption: { backgroundColor: palette.primary },
  optionText: { ...Typography.title3, color: palette.mutedForeground },
  selectedText: { fontWeight: '600', color: palette.primaryForeground },
}));
