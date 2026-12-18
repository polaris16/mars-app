import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Keyboard, Platform, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { ContentPressable, ContentSurface } from '@/components/ui/common/content-surface';
import { GlassBackToolbar } from '@/components/ui/common/glass-back-toolbar';
import { GlassPressable, GlassScreen } from '@/components/ui/common/glass-surface';
import { ScreenLoading } from '@/components/ui/common/screen-loading';
import { Typography } from '@/constants/typography';
import { useInputHeight } from '@/hooks/use-input-height';
import { createStyles, useFeatureColors, usePalette } from '@/hooks/use-theme';
import { fetchYouthPartners } from '@/services/benefits';
import { useAuth } from '@/store/AuthContext';
import { useCompanionSession } from '@/store/companion-session';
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
  const styles = useStyles();
  const palette = usePalette();
  const featureColors = useFeatureColors();
  const router = useRouter();
  const { user } = useAuth();
  const { bookings } = useCompanionSession();
  const insets = useSafeAreaInsets();
  const { width, fontScale } = useWindowDimensions();
  const inputHeight = useInputHeight();
  const { balanceId } = useLocalSearchParams<{ balanceId?: string }>();
  const [reload, setReload] = useState(0);
  const requestKey = JSON.stringify([balanceId, reload]);
  const [result, setResult] = useState<{ key: string; partners: YouthPartner[]; error: string } | null>(null);
  const partners = result?.key === requestKey ? result.partners : [];
  const loading = Boolean(balanceId) && result?.key !== requestKey;
  const error = !balanceId ? '缺少权益余额，请从权益页面进入。' : result?.key === requestKey ? result.error : '';
  const [filter, setFilter] = useState('全部');
  useEffect(() => {
    let active = true;
    if (!balanceId) return;
    async function loadPartners() {
      const all: YouthPartner[] = [];
      for (let page = 1; active; page++) {
        const response = await fetchYouthPartners(balanceId!, page);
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
      .filter(companion => !bookings[String(companion.partner_id)])
      .map(companion => ({ companion, overlap: interests.filter(interest => searchableText(companion).includes(interest)).length }))
      .sort((left, right) => right.overlap - left.overlap || (right.companion.average_rating ?? 0) - (left.companion.average_rating ?? 0));
    const match = matches[0]?.companion;
    setRecommendedId(match ? String(match.partner_id) : null);
    showNotice(match ? `推荐 · ${match.display_name}` : '当前筛选下暂无可推荐的伙伴');
  };

  const openCompanion = (id: string) => {
    Keyboard.dismiss();
    router.push({ pathname: '/companions/[id]', params: { id } });
  };

  return (
    <GlassScreen>
      <SafeAreaView style={styles.fill} edges={['top', 'bottom', 'left', 'right']}>
        <View style={styles.page}>
          <View style={styles.header}>
            <GlassBackToolbar title="" onBack={() => router.canGoBack() ? router.back() : router.replace('/benefits')} />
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
              <Ionicons name={searchOpen ? 'close' : 'search-outline'} size={22} color={palette.foreground} accessible={false} />
            </GlassPressable>
          </View>

          {searchOpen && (
            <ContentSurface style={styles.searchField}>
              <Ionicons name="search-outline" size={19} color={palette.mutedForeground} accessible={false} />
              <TextInput
                autoFocus
                accessibilityLabel="搜索伙伴姓名、专业或技能"
                placeholder="搜索姓名、专业或技能"
                placeholderTextColor={palette.placeholder}
                autoCorrect={false}
                returnKeyType="search"
                value={query}
                onChangeText={setQuery}
                style={[styles.input, { minHeight: inputHeight }]}
              />
            </ContentSurface>
          )}

          <ScrollView
            style={styles.fill}
            contentContainerStyle={styles.content}
            keyboardDismissMode="on-drag"
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <ContentSurface tone="dark" style={[styles.banner, singleColumn && styles.bannerStacked]}>
              <Text accessibilityRole="header" dynamicTypeRamp="headline" style={styles.bannerTitle}>找到志趣相投的青年伙伴</Text>
              <ContentPressable onPress={recommendCompanion} surfaceStyle={styles.matchButton}>
                <Ionicons name="sparkles" size={16} color={featureColors.aiSparkle} accessible={false} />
                <Text dynamicTypeRamp="footnote" style={styles.matchLabel}>AI 选伙伴</Text>
              </ContentPressable>
            </ContentSurface>

            <ScrollView horizontal keyboardShouldPersistTaps="handled" showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
              {filters.map(item => (
                <ContentPressable
                  key={item}
                  tone={item === filter ? 'dark' : 'light'}
                  accessibilityState={{ selected: item === filter }}
                  onPress={() => setFilter(item)}
                  surfaceStyle={styles.filter}
                >
                  <Text dynamicTypeRamp="footnote" style={[styles.filterLabel, item === filter && styles.inverse]}>{item}</Text>
                </ContentPressable>
              ))}
            </ScrollView>

            {loading ? <ScreenLoading label="正在加载伙伴" /> : error ? (
              <ContentSurface style={styles.empty}>
                <Text dynamicTypeRamp="subheadline" style={styles.secondary}>{error}</Text>
                {balanceId && <ContentPressable onPress={() => setReload(value => value + 1)} surfaceStyle={styles.filter}><Text style={styles.filterLabel}>重试</Text></ContentPressable>}
              </ContentSurface>
            ) : orderedCompanions.length ? (
              <View style={styles.grid}>
                {orderedCompanions.map(companion => (
                  <CompanionCard
                    key={companion.partner_id}
                    companion={companion}
                    width={cardWidth}
                    booked={Boolean(bookings[String(companion.partner_id)])}
                    onOpen={() => openCompanion(String(companion.partner_id))}
                  />
                ))}
              </View>
            ) : (
              <ContentSurface style={styles.empty}>
                <Text dynamicTypeRamp="headline" style={styles.name}>没有符合条件的伙伴</Text>
                <ContentPressable
                  onPress={() => { setQuery(''); setFilter('全部'); }}
                  tone="muted"
                  surfaceStyle={styles.filter}
                >
                  <Text dynamicTypeRamp="footnote" style={styles.filterLabel}>查看全部伙伴</Text>
                </ContentPressable>
              </ContentSurface>
            )}
          </ScrollView>

          <View pointerEvents="none" accessibilityLiveRegion="polite" style={styles.noticeDock}>
            {notice ? (
              <ContentSurface tone="dark" style={styles.notice}>
                <Text dynamicTypeRamp="footnote" style={[styles.secondary, styles.inverse]}>{notice}</Text>
              </ContentSurface>
            ) : null}
          </View>
        </View>
      </SafeAreaView>
    </GlassScreen>
  );
}

function CompanionCard({ companion, width, booked, onOpen }: { companion: YouthPartner; width: number; booked: boolean; onOpen: () => void }) {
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
      <View style={styles.portraitFrame}>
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
        {earliest && <Text dynamicTypeRamp="caption1" style={styles.caption}>最早可约 {earliest}（北京时间）</Text>}
        <View style={styles.tags}>
          {skills.map(skill => <Text key={skill} dynamicTypeRamp="caption1" style={[styles.caption, styles.tag]}>{skill}</Text>)}
        </View>
      </View>
      <View style={styles.cardFooter}>
        <View style={styles.rating}>
          <Ionicons name="star" size={14} color={featureColors.ratingStar} accessible={false} />
          <Text dynamicTypeRamp="footnote" style={styles.ratingLabel}>{rating == null ? '暂无评分' : rating.toFixed(1)}</Text>
          <Text dynamicTypeRamp="caption1" style={styles.caption}>({reviews}次)</Text>
        </View>
        <View style={styles.cardIndicator}>
          {booked && <Text dynamicTypeRamp="caption1" style={styles.caption}>已记录</Text>}
          <Ionicons name="chevron-forward" size={16} color={palette.mutedForeground} accessible={false} />
        </View>
      </View>
    </ContentPressable>
  );
}

const useStyles = createStyles(palette => ({
  fill: { flex: 1 },
  page: { flex: 1, width: '100%', maxWidth: contentMaxWidth, alignSelf: 'center' },
  header: { minHeight: 64, paddingHorizontal: pagePadding, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  searchButton: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  searchField: { marginHorizontal: pagePadding, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, gap: 8, borderRadius: 16 },
  input: { ...Typography.body, color: palette.foreground, flex: 1, minWidth: 0, paddingVertical: 12 },
  content: { paddingHorizontal: pagePadding, paddingTop: 8, paddingBottom: 32, gap: 12 },
  banner: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, padding: 14, borderRadius: 20 },
  bannerStacked: { flexDirection: 'column', alignItems: 'flex-start' },
  bannerTitle: { ...Typography.headline, color: palette.primaryForeground, flexShrink: 1 },
  matchButton: { minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, paddingHorizontal: 12, paddingVertical: 6 },
  matchLabel: { ...Typography.footnoteEmphasized, color: palette.foreground },
  filters: { gap: 7, paddingVertical: 2 },
  filter: { minHeight: 44, paddingHorizontal: 14, paddingVertical: 8, justifyContent: 'center', alignItems: 'center' },
  filterLabel: { ...Typography.footnoteEmphasized, color: palette.subtleForeground, textAlign: 'center' },
  inverse: { color: palette.primaryForeground },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: cardGap },
  card: { flexGrow: 1, padding: 12, gap: 10 },
  portraitFrame: { aspectRatio: 4 / 5, borderRadius: 16, backgroundColor: palette.fill, overflow: 'hidden' },
  portrait: { width: '100%', height: '100%' },
  availability: { position: 'absolute', top: 8, left: 8, flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 16, backgroundColor: palette.primary, maxWidth: '90%' },
  availabilityLabel: { ...Typography.caption1Emphasized, color: palette.primaryForeground, flexShrink: 1 },
  dot: { width: 6, height: 6, borderRadius: 3 },
  cardDetails: { flexGrow: 1, gap: 5 },
  cardHeading: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'baseline', gap: 4 },
  name: { ...Typography.headline, color: palette.foreground, flexShrink: 1 },
  secondary: { ...Typography.footnote, color: palette.mutedForeground },
  caption: { ...Typography.caption1, color: palette.mutedForeground, flexShrink: 1 },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
  tag: { backgroundColor: palette.muted, paddingHorizontal: 6, paddingVertical: 3, borderRadius: 5 },
  cardFooter: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 6, paddingTop: 10, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: palette.border },
  rating: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 3 },
  ratingLabel: { ...Typography.footnoteEmphasized, color: palette.foreground },
  cardIndicator: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  empty: { padding: 20, gap: 10, alignItems: 'center' },
  noticeDock: { position: 'absolute', bottom: 12, left: pagePadding, right: pagePadding, alignItems: 'center' },
  notice: { maxWidth: '100%', borderRadius: 18, paddingHorizontal: 16, paddingVertical: 10 },
}));
