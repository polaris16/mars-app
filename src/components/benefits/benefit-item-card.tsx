import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Text, View } from 'react-native';

import { ContentSurface } from '@/components/ui/common/content-surface';
import { DarkButton } from '@/components/ui/common/dark-button';
import { Typography } from '@/constants/typography';
import { createStyles, usePalette } from '@/hooks/use-theme';
import type { BenefitCard } from '@/types/benefits';

type BenefitItemCardProps = {
  benefit: BenefitCard;
  planName: string;
  width?: number;
};

export function BenefitItemCard({ benefit, planName, width }: BenefitItemCardProps) {
  const styles = useStyles();
  const palette = usePalette();
  const router = useRouter();
  const exhausted = benefit.status === 'exhausted' || benefit.remaining_count <= 0;
  const available = !exhausted && benefit.status === 'available';
  const label = exhausted ? '已用完' : available ? '去使用' : '暂不可用';

  return (
    <ContentSurface style={[styles.card, width != null && { width }]}>
      <View style={styles.heading}>
        <View style={styles.plan}>
          <Ionicons name="shield-checkmark-outline" size={16} color={palette.selection} accessible={false} />
          <Text dynamicTypeRamp="footnote" style={styles.planName}>{planName}</Text>
        </View>
        <Text accessibilityRole="header" dynamicTypeRamp="title3" style={styles.title}>{benefit.name}</Text>
        {benefit.summary ? <Text dynamicTypeRamp="subheadline" style={styles.description}>{benefit.summary}</Text> : null}
      </View>
      <View style={styles.details}>
        <Text dynamicTypeRamp="footnote" style={styles.validity}>{formatValidity(benefit)}</Text>
        <View style={styles.footer}>
          <Text dynamicTypeRamp="footnote" style={styles.count}>剩余 {benefit.remaining_count} 次 · 已使用 {benefit.used_count} 次</Text>
          <DarkButton
            label={label}
            accessibilityLabel={`${benefit.name}，${planName}，${label}`}
            disabled={!available || benefit.available_balance_id == null}
            onPress={() => {
              if (benefit.available_balance_id == null) return;
              if (benefit.available_balance_id === 14) {
                router.push('/try-on');
                return;
              }
              router.push({ pathname: '/companions', params: { balanceId: String(benefit.available_balance_id) } });
            }}
          />
        </View>
      </View>
    </ContentSurface>
  );
}

function formatValidity(card: BenefitCard) {
  if (!card.valid_from && !card.valid_until) return '有效期以服务说明为准';
  const formatter = new Intl.DateTimeFormat('zh-CN', {
    timeZone: card.display_timezone ?? undefined, year: 'numeric', month: '2-digit', day: '2-digit',
  });
  const format = (value: string | null) => value ? formatter.format(new Date(value)) : '不限';
  return `有效期 ${format(card.valid_from)} 至 ${format(card.valid_until)}`;
}

const useStyles = createStyles(palette => ({
  card: { padding: 16, gap: 16, justifyContent: 'space-between' },
  heading: { gap: 6 },
  plan: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  planName: { ...Typography.footnoteEmphasized, color: palette.selection, flexShrink: 1 },
  title: { ...Typography.title3, color: palette.foreground },
  description: { ...Typography.subhead, color: palette.subtleForeground },
  details: { gap: 6 },
  footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 },
  count: { ...Typography.footnoteEmphasized, color: palette.subtleForeground },
  validity: { ...Typography.footnote, color: palette.mutedForeground },
}));
