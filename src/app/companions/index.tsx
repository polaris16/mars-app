import { Image } from 'expo-image';
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { ChevronRight, Search, Star, X } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Keyboard, Platform, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ContentPressable, ContentSurface } from '@/components/ui/common/content-surface';
import { FloatingHeader, useFloatingListLayout } from '@/components/ui/common/floating-layout';
import { GlassPressable, GlassScreen } from '@/components/ui/common/glass-surface';
import { ScreenLoading } from '@/components/ui/common/screen-loading';
import { Button, ButtonText } from '@/components/ui/gluestack/button';
import { Input, InputField } from '@/components/ui/gluestack/input';
import { Typography } from '@/constants/typography';
import { createStyles, useFeatureColors, usePalette } from '@/hooks/use-theme';
import { fetchYouthPartners } from '@/services/benefits';
import { useAuth } from '@/store/AuthContext';
import type { YouthPartner } from '@/types/youth-partner';

const contentMaxWidth = 680;
const pagePadding = 16;
const cardGap = 12;
const timeFormatter = new Intl.DateTimeFormat('zh-CN', {
  timeZone: 'Asia/Shanghai', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});

function availabilityText(partner: YouthPartner) {
  switch (partner.availability_label) {
    case 'today': return '今日可约';
    case 'tomorrow': return '可约明天';
    case 'this_week': return '可约本周';
    default: return '暂无可约时间';
  }
}

function searchableText(partner: YouthPartner) {
  return [partner.display_name, partner.education_label, partner.major, partner.bio, ...partner.tags].join(' ').toLowerCase();
}

function matchesFilter(partner: YouthPartner, filter: string) {
  if (filter === '全部') return true;
  if (filter === '今日可约') return partner.availability_label === 'today';
  if (filter === '高分推荐') return partner.average_rating != null && partner.average_rating >= 4.5;
  return partner.tags.includes(filter);
}

export default function CompanionsScreen() {
  const { balanceId } = useLocalSearchParams<{ balanceId?: string }>();
  // 深链或被拦截的演示路由没有权益上下文，先回到礼遇选择权益。
  if (!balanceId) return <Redirect href="/benefits" />;
  return <CompanionList balanceId={balanceId} />;
}

function CompanionList({ balanceId }: { balanceId: string }) {
  const styles = useStyles();
  const palette = usePalette();
  const featureColors = useFeatureColors();
  const router = useRouter();
  const { user } = useAuth();
  const insets = useSafeAreaInsets();
  const { width, fontScale } = useWindowDimensions();
  const { setHeaderHeight, contentPadding } = useFloatingListLayout({ contentGutter: pagePadding, hasDock: false });
  const [reload, setReload] = useState(0);
  const requestKey = JSON.stringify([balanceId, reload]);
  const [result, setResult] = useState<{ key: string; partners: YouthPartner[]; error: string } | null>(null);
  const partners = result?.key === requestKey ? result.partners : [];
  const loading = result?.key !== requestKey;
  const error = result?.key === requestKey ? result.error : '';
  const [filter, setFilter] = useState('全部');
  useEffect(() => {
    let active = true;
    async function loadPartners() {
      const all: YouthPartner[] = [];
      for (let page = 1; active; page++) {
        const response = await fetchYouthPartners(balanceId, page);
        if (!active) return;
        all.push(...response.items);
        if (!response.items.length || page * response.page_size >= response.total) break;
      }
      if (active) setResult({ key: requestKey, partners: all, error: '' });
    }
    void loadPartners().catch(error => {
      if (active) setResult({ key: requestKey, partners: [], error: error instanceof Error ? error.message : '加载伙伴失败' });
    });
    return () => { active = false; };
  }, [balanceId, requestKey]);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [recommendedId, setRecommendedId] = useState<string | null>(null);
  const [notice, setNotice] = useState('');
  const noticeTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => () => clearTimeout(noticeTimer.current), []);

  const availableWidth = Math.min(contentMaxWidth, width - insets.left - insets.right) - pagePadding * 2;
  const singleColumn = fontScale >= 1.5 || availableWidth < 300;
  const cardWidth = singleColumn ? availableWidth : (availableWidth - cardGap) / 2;
  const keyword = query.trim().toLowerCase();
  const filters = ['全部', '今日可约', '高分推荐', ...new Set(partners.flatMap(partner => partner.tags))].filter((item, index, all) => all.indexOf(item) === index);
  const visibleCompanions = partners.filter(companion => matchesFilter(companion, filter) && searchableText(companion).includes(keyword));
  const recommended = visibleCompanions.find(companion => String(companion.partner_id) === recommendedId);
  const orderedCompanions = recommended
    ? [recommended, ...visibleCompanions.filter(companion => companion.partner_id !== recommended.partner_id)]
    : visibleCompanions;

  const showNotice = (message: string) => {
    clearTimeout(noticeTimer.current);
    setNotice(message);
    if (Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(message);
    noticeTimer.current = setTimeout(() => setNotice(''), 3200);
  };

  const recommendCompanion = () => {
    Keyboard.dismiss();
    const interests = (user?.interests ?? []).map(interest => interest.trim().toLowerCase()).filter(Boolean);
    const matches = visibleCompanions
      .map(companion => ({ companion, overlap: interests.filter(interest => searchableText(companion).includes(interest)).length }))
      .sort((left, right) => right.overlap - left.overlap || (right.companion.average_rating ?? 0) - (left.companion.average_rating ?? 0));
    const match = matches[0]?.companion;
    setRecommendedId(match ? String(match.partner_id) : null);
    showNotice(match ? `推荐 · ${match.display_name}` : '当前筛选下暂无可推荐的伙伴');
  };

  const openCompanion = (id: string) => {
    Keyboard.dismiss();
    router.push({ pathname: '/companions/[id]', params: { id, balanceId } });
  };

  return (
    <GlassScreen>
      <View style={[styles.page, { maxWidth: contentMaxWidth + insets.left + insets.right }]}>
        <FloatingHeader
          onBack={() => router.canGoBack() ? router.back() : router.replace('/benefits')}
          onHeightChange={setHeaderHeight}
          right={
            <View pointerEvents="box-none" style={styles.headerRight}>
              {searchOpen && (
                <View style={styles.searchArea}>
                  <Input variant="surface" style={styles.searchField}>
                    <Search size={19} color={palette.mutedForeground} strokeWidth={2} accessible={false} />
                    <InputField
                      autoFocus
                      accessibilityLabel="搜索伙伴姓名、专业或技能"
                      placeholder="搜索姓名、专业或技能"
                      autoCorrect={false}
                      returnKeyType="search"
                      value={query}
                      onChangeText={setQuery}
                    />
                  </Input>
                </View>
              )}
              <GlassPressable
                accessibilityLabel={searchOpen ? '关闭搜索' : '搜索伙伴'}
                onPress={() => {
                  if (searchOpen) {
                    Keyboard.dismiss();
                    setQuery('');
                  }
                  setSearchOpen(!searchOpen);
                }}
                surfaceStyle={styles.searchButton}
              >
                {searchOpen
                  ? <X size={22} color={palette.foreground} strokeWidth={2} accessible={false} />
                  : <Search size={22} color={palette.foreground} strokeWidth={2} accessible={false} />}
              </GlassPressable>
            </View>
          }
        />

        <ScrollView
          style={styles.fill}
          automaticallyAdjustContentInsets={false}
          contentInsetAdjustmentBehavior="never"
          contentContainerStyle={[styles.content, contentPadding]}
          keyboardDismissMode="on-drag"
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Text accessibilityRole="header" dynamicTypeRamp="title2" style={styles.intro}>找到志趣相投的青年伙伴</Text>
          <ScrollView horizontal keyboardShouldPersistTaps="handled" showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
            {filters.map(item => (
              <Button
                key={item}
                action={item === filter ? 'primary' : 'surface'}
                size="sm"
                accessibilityState={{ selected: item === filter }}
                onPress={() => setFilter(item)}
                style={styles.filter}
              >
                <ButtonText style={item !== filter ? styles.filterLabel : undefined}>{item}</ButtonText>
              </Button>
            ))}
          </ScrollView>

          {loading ? <ScreenLoading label="正在加载伙伴" /> : error ? (
            <ContentSurface style={styles.empty}>
              <Text dynamicTypeRamp="subheadline" style={styles.secondary}>{error}</Text>
              <Button action="muted" size="sm" onPress={() => setReload(value => value + 1)} style={styles.filter}>
                <ButtonText style={styles.filterLabel}>重试</ButtonText>
              </Button>
            </ContentSurface>
          ) : orderedCompanions.length ? (
            <View style={styles.grid}>
              {orderedCompanions.map(companion => (
                <CompanionCard
                  key={companion.partner_id}
                  companion={companion}
                  width={cardWidth}
                  capped={singleColumn}
                  onOpen={() => openCompanion(String(companion.partner_id))}
                />
              ))}
            </View>
          ) : (
            <ContentSurface style={styles.empty}>
              <Text dynamicTypeRamp="headline" style={styles.name}>没有符合条件的伙伴</Text>
              <Button
                action="muted"
                size="sm"
                onPress={() => { setQuery(''); setFilter('全部'); }}
                style={styles.filter}
              >
                <ButtonText style={styles.filterLabel}>查看全部伙伴</ButtonText>
              </Button>
            </ContentSurface>
          )}
        </ScrollView>

        <View
          pointerEvents="none"
          accessibilityLiveRegion="polite"
          style={[styles.noticeDock, { bottom: insets.bottom + 12, left: insets.left + pagePadding, right: insets.right + pagePadding }]}
        >
          {notice ? (
            <ContentSurface tone="dark" style={styles.notice}>
              <Text dynamicTypeRamp="footnote" style={[styles.secondary, styles.inverse]}>{notice}</Text>
            </ContentSurface>
          ) : null}
        </View>
      </View>
    </GlassScreen>
  );
}

function CompanionCard({ companion, width, capped, onOpen }: { companion: YouthPartner; width: number; capped: boolean; onOpen: () => void }) {
  const styles = useStyles();
  const palette = usePalette();
  const featureColors = useFeatureColors();
  const { display_name: name, education_label: role, major, bio, tags: skills, average_rating: rating, rating_count: reviews } = companion;
  const availability = availabilityText(companion);
  const date = companion.earliest_start_at ? new Date(companion.earliest_start_at) : null;
  const earliest = date && !Number.isNaN(date.getTime()) ? timeFormatter.format(date) : null;
  const color = companion.availability_label === 'today' ? featureColors.availability.today
    : companion.availability_label === 'tomorrow' ? featureColors.availability.tomorrow
      : featureColors.availability.thisWeek;
  return (
    <ContentPressable
      accessibilityLabel={[name, role, major, availability, ...skills, rating == null ? '暂无评分' : '评分 ' + rating.toFixed(1) + '，评价 ' + reviews + ' 次'].filter(Boolean).join('，')}
      accessibilityHint="打开伙伴详情"
      onPress={onOpen}
      style={{ width }}
      surfaceStyle={styles.card}
    >
      <View style={[styles.portraitFrame, capped && styles.portraitFrameCapped]}>
        {companion.photo && <Image source={companion.photo.image_url} style={styles.portrait} contentFit="cover" accessible={false} />}
        <View style={styles.availability}>
          <View style={[styles.dot, { backgroundColor: color }]} />
          <Text dynamicTypeRamp="caption1" style={styles.availabilityLabel}>{availability}</Text>
        </View>
      </View>
      <View style={styles.cardDetails}>
        <View style={styles.cardHeading}>
          <Text dynamicTypeRamp="headline" style={styles.name}>{name}</Text>
          {role && <Text dynamicTypeRamp="caption1" style={styles.caption}>{role}</Text>}
        </View>
        {[major, bio].filter(Boolean).join(' · ') ? <Text dynamicTypeRamp="footnote" style={styles.secondary}>{[major, bio].filter(Boolean).join(' · ')}</Text> : null}
        {earliest && <Text dynamicTypeRamp="caption1" style={styles.caption}>最早可约 {earliest}</Text>}
        <View style={styles.tags}>
          {skills.map(skill => <Text key={skill} dynamicTypeRamp="caption1" style={[styles.caption, styles.tag]}>{skill}</Text>)}
        </View>
      </View>
      <View style={styles.cardFooter}>
        <View style={styles.rating}>
          <Star size={14} color={featureColors.ratingStar} fill={featureColors.ratingStar} strokeWidth={2} accessible={false} />
          <Text dynamicTypeRamp="footnote" style={styles.ratingLabel}>{rating == null ? '暂无评分' : rating.toFixed(1)}</Text>
          <Text dynamicTypeRamp="caption1" style={styles.caption}>({reviews}次)</Text>
        </View>
        <ChevronRight size={16} color={palette.mutedForeground} strokeWidth={2} accessible={false} />
      </View>
    </ContentPressable>
  );
}

const useStyles = createStyles(palette => ({
  fill: { flex: 1 },
  page: { flex: 1, width: '100%', alignSelf: 'center' },
  headerRight: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 8 },
  searchButton: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  // The shadow keeps the field distinct when white cards scroll under it.
  searchArea: { flex: 1, minWidth: 0, borderRadius: 16, boxShadow: '0 2px 12px rgba(23, 23, 23, 0.1)' },
  searchField: { paddingInline: 14 },
  content: { gap: 12 },
  intro: { ...Typography.title2, color: palette.foreground },
  banner: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, padding: 14, borderRadius: 20 },
  bannerStacked: { flexDirection: 'column', alignItems: 'flex-start' },
  bannerTitle: { ...Typography.headline, color: palette.primaryForeground, flexShrink: 1 },
  matchButton: { gap: 5, paddingHorizontal: 12, paddingVertical: 6 },
  matchLabel: { color: palette.foreground },
  filters: { gap: 7, paddingVertical: 2 },
  filter: { paddingHorizontal: 14, paddingVertical: 8 },
  filterLabel: { color: palette.subtleForeground },
  inverse: { color: palette.primaryForeground },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: cardGap },
  // 照片贴齐卡片左右和顶部；文字区保留内边距。圆角裁切避免图片溢出卡片。
  card: { flexGrow: 1, overflow: 'hidden', paddingBottom: 12, borderRadius: 24 },
  portraitFrame: { width: '100%', aspectRatio: 4 / 5, backgroundColor: palette.fill, overflow: 'hidden' },
  // 单列时卡片很宽，限制高度避免一张图占满一屏。
  portraitFrameCapped: { maxHeight: 240 },
  portrait: { width: '100%', height: '100%' },
  availability: { position: 'absolute', top: 8, left: 8, flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 16, backgroundColor: palette.primary, maxWidth: '90%' },
  availabilityLabel: { ...Typography.caption1Emphasized, color: palette.primaryForeground, flexShrink: 1 },
  dot: { width: 6, height: 6, borderRadius: 3 },
  cardDetails: { flexGrow: 1, gap: 5, paddingHorizontal: 12, paddingTop: 10, paddingBottom: 10 },
  cardHeading: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'baseline', gap: 4 },
  name: { ...Typography.headline, color: palette.foreground, flexShrink: 1 },
  secondary: { ...Typography.footnote, color: palette.mutedForeground },
  caption: { ...Typography.caption1, color: palette.mutedForeground, flexShrink: 1 },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
  tag: { backgroundColor: palette.muted, paddingHorizontal: 6, paddingVertical: 3, borderRadius: 5 },
  cardFooter: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 6, marginHorizontal: 12, paddingTop: 10, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: palette.border },
  rating: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 3 },
  ratingLabel: { ...Typography.footnoteEmphasized, color: palette.foreground },
  empty: { padding: 20, gap: 10, alignItems: 'center' },
  noticeDock: { position: 'absolute', alignItems: 'center' },
  notice: { maxWidth: '100%', borderRadius: 18, paddingHorizontal: 16, paddingVertical: 10 },
}));
