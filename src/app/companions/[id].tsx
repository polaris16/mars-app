import { Bookmark, Calendar, MessageCircle, MessageCircleMore, RefreshCw, Share as ShareIcon, Star, User } from 'lucide-react-native';
import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BottomSheet, BottomSheetScrollView } from '@/components/ui/common/bottom-sheet';
import { ContentSurface } from '@/components/ui/common/content-surface';
import { DarkButton } from '@/components/ui/common/dark-button';
import { GlassBackToolbar } from '@/components/ui/common/glass-back-toolbar';
import { GlassPressable, GlassScreen } from '@/components/ui/common/glass-surface';
import { Button, ButtonText } from '@/components/ui/gluestack/button';
import { GlassContainer } from '@/components/ui/gluestack/liquid-glass';
import { createStyles, useFeatureColors, usePalette } from '@/hooks/use-theme';
import { companions, type CompanionFeedback } from '@/constants/companions';
import { Typography } from '@/constants/typography';
import { fetchYouthPartnerDetail } from '@/services/benefits';
import type { YouthPartnerDetail } from '@/types/youth-partner';
import { ScreenLoading } from '@/components/ui/common/screen-loading';
import { redirectToError } from '@/utils/redirect-to-error';

export default function CompanionDetailsScreen() {
  const styles = useStyles();
  const router = useRouter();
  const { id, balanceId } = useLocalSearchParams<{ id: string; balanceId?: string }>();
  const [attempt, setAttempt] = useState(0);
  const requestKey = JSON.stringify([id, balanceId, attempt]);
  const [result, setResult] = useState<{ key: string; data?: YouthPartnerDetail; error?: string } | null>(null);
  useEffect(() => {
    let active = true;
    if (!id || !balanceId) return;
    void fetchYouthPartnerDetail(id, balanceId).then(data => {
      if (active) setResult({ key: requestKey, data });
    }).catch(error => {
      if (active) setResult({ key: requestKey, error: error instanceof Error ? error.message : '加载伙伴详情失败' });
    });
    return () => { active = false; };
  }, [id, balanceId, requestKey]);
  const current = result?.key === requestKey ? result : null;
  const goBack = () => router.canGoBack() ? router.back() : router.replace('/benefits');

  if (current?.data && balanceId) return <CompanionDetails key={requestKey} companion={current.data} balanceId={balanceId} onBack={goBack} />;

  return (
    <GlassScreen>
      <SafeAreaView style={styles.page}>
        <View style={styles.header}><GlassBackToolbar title="" onBack={goBack} /></View>
        {id && balanceId && !current ? <ScreenLoading label="正在加载伙伴详情" /> : (
          <ContentSurface style={styles.unavailable}>
            <Text dynamicTypeRamp="subheadline" style={styles.secondary}>{!balanceId ? '缺少权益余额，请从权益页面进入。' : current?.error ?? '找不到这位青年伙伴。'}</Text>
            {id && balanceId && (
              <Button action="muted" size="md" accessibilityLabel="重试" onPress={() => setAttempt(value => value + 1)} style={styles.retryButton}>
                <RefreshCw size={20} color={styles.heading.color} strokeWidth={2} accessible={false} />
              </Button>
            )}
          </ContentSurface>
        )}
      </SafeAreaView>
    </GlassScreen>
  );
}

function CompanionDetails({ companion, balanceId, onBack }: { companion: YouthPartnerDetail; balanceId: string; onBack: () => void }) {
  const styles = useStyles();
  const palette = usePalette();
  const router = useRouter();
  const { display_name: name, education_label: role, major, bio, photo, message_to_users: message,
    average_rating: rating, rating_count: reviews, specialties: skills } = companion;
  const [panel, setPanel] = useState<'chat' | 'share' | 'favorite' | 'book' | null>(null);
  const favorite = companion.is_marked;
  const description = [major, bio].filter(Boolean).join(' · ');
  const availability = companion.availability_label === 'today' ? '今日可约'
    : companion.availability_label === 'tomorrow' ? '可约明天'
      : companion.availability_label === 'this_week' ? '可约本周' : '暂无可约时间';
  const demoFeedback = companions.find(item => item.profile?.feedback.length)?.profile?.feedback ?? [];
  const shareMessage = `美刻青年伙伴 · ${name}\n${role} · ${description}\n擅长 ${skills.join('、')}`;

  const shareProfile = async () => {
    try {
      if (Platform.OS === 'web') {
        if (navigator.share) await navigator.share({ title: name, text: shareMessage });
        else setPanel('share');
      } else {
        await Share.share({ title: name, message: shareMessage });
      }
    } catch (error) {
      if (!(error instanceof Error && error.name === 'AbortError')) redirectToError();
    }
  };

  return (
    <GlassScreen>
      <SafeAreaView style={styles.page} edges={['top', 'bottom', 'left', 'right']}>
        <View style={styles.header}>
          <GlassBackToolbar title="" onBack={onBack} />
          <GlassContainer spacing={8} style={styles.headerActions}>
            <GlassPressable accessibilityLabel={`分享${name}的资料`} onPress={shareProfile} surfaceStyle={styles.iconButton}>
              <ShareIcon size={22} color={palette.foreground} strokeWidth={2} accessible={false} />
            </GlassPressable>
            <GlassPressable accessibilityLabel={favorite ? '已收藏' : '未收藏'} accessibilityState={{ selected: favorite }} onPress={() => setPanel('favorite')} surfaceStyle={styles.iconButton}>
              <Bookmark size={21} color={palette.foreground} fill={favorite ? palette.foreground : 'none'} strokeWidth={2} accessible={false} />
            </GlassPressable>
          </GlassContainer>
        </View>

        <ScrollView style={styles.scroll} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <View style={styles.portraitFrame}>
            {photo && <Image source={photo.image_url} contentFit="cover" style={StyleSheet.absoluteFill} accessible={false} />}
            <View style={styles.availability}>
              <View style={styles.availabilityDot} />
              <Text dynamicTypeRamp="footnote" style={styles.caption}>{availability}</Text>
            </View>
          </View>

          <View style={styles.identity}>
            <View style={styles.identityHeading}>
              <Text accessibilityRole="header" dynamicTypeRamp="title1" style={styles.name}>{name}</Text>
              {role && <Text dynamicTypeRamp="footnote" style={styles.tag}>{role}</Text>}
            </View>
            <Text dynamicTypeRamp="subheadline" style={styles.secondary}>{description}</Text>
            {companion.earliest_start_at && <Text dynamicTypeRamp="footnote" style={styles.caption}>
              最早可约 {formatEarliest(companion.earliest_start_at)}
            </Text>}
          </View>

          <View style={styles.stats}>
            <Stat label="服务时长" value={formatDuration(companion.total_service_seconds)} />
            <Stat label="好评评分" value={rating == null ? '暂无评分' : rating.toFixed(1)} ratingStar />
            <Stat label="完成服务" value={String(companion.completed_service_count) + ' 次'} />
          </View>

          <View style={styles.section}>
            <Text accessibilityRole="header" dynamicTypeRamp="title2" style={styles.sectionTitle}>擅长领域</Text>
            <View style={styles.wrap}>
              {skills.map(skill => <Text key={skill} dynamicTypeRamp="footnote" style={styles.tag}>{skill}</Text>)}
            </View>
          </View>

          <ContentSurface style={styles.messageCard}>
            <View style={styles.inline}>
              <View style={styles.symbol}><MessageCircleMore size={18} color={palette.subtleForeground} strokeWidth={2} accessible={false} /></View>
              <Text accessibilityRole="header" dynamicTypeRamp="headline" style={styles.heading}>伙伴寄语</Text>
            </View>
            <Text dynamicTypeRamp="subheadline" style={styles.secondary}>{message || '暂无伙伴寄语'}</Text>
          </ContentSurface>

          <View style={styles.section}>
            <View style={styles.sectionHeading}>
              <Text accessibilityRole="header" dynamicTypeRamp="title2" style={styles.sectionTitle}>交流反馈</Text>
              <Text dynamicTypeRamp="footnote" style={styles.caption}>{reviews} 条反馈 · 内容为演示数据</Text>
            </View>
            {demoFeedback.map(feedback => <FeedbackCard key={feedback.author} feedback={feedback} />)}
          </View>
        </ScrollView>

        <View style={styles.footer}>
          <View style={styles.footerActions}>
            <Button
              action="muted"
              size="lg"
              accessibilityLabel={`私聊${name}`}
              isDisabled={!companion.can_consult}
              onPress={() => setPanel('chat')}
              style={styles.chatButton}
            >
              <MessageCircle size={21} color={palette.foreground} strokeWidth={2} accessible={false} />
              <ButtonText dynamicTypeRamp="footnote" style={styles.actionLabel}>私聊</ButtonText>
            </Button>
            <DarkButton
              size="large"
              label={companion.can_book ? '立即预约' : '暂不可预约'}
              accessibilityLabel={companion.can_book ? `立即预约${name}` : `${name}暂不可预约`}
              trailingIcon={Calendar}
              disabled={!companion.can_book}
              onPress={() => router.push({ pathname: '/companions/booking/[id]', params: { id: String(companion.partner_id), balanceId } })}
              style={styles.bookTarget}
            />
          </View>
        </View>
      </SafeAreaView>

      <BottomSheet
        visible={panel !== null}
        title={panel === 'chat' ? '私聊咨询' : panel === 'favorite' ? '收藏状态' : panel === 'book' ? '预约' : '分享伙伴资料'}
        onClose={() => setPanel(null)}
        closeLabel="关闭"
        dismissOnBackdropPress
      >
        {panel !== null && (
          <BottomSheetScrollView>
            <Text selectable={panel === 'share'} dynamicTypeRamp="subheadline" style={styles.secondary}>
              {panel === 'chat' ? '私聊服务暂未接入。'
                : panel === 'favorite' ? (favorite ? '已收藏。收藏操作暂未接入。' : '未收藏。收藏操作暂未接入。')
                  : panel === 'book' ? '预约操作暂未接入。' : shareMessage}
            </Text>
          </BottomSheetScrollView>
        )}
      </BottomSheet>
    </GlassScreen>
  );
}

function formatDuration(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  return hours ? `${hours} 小时 ${minutes % 60} 分钟` : `${minutes} 分钟`;
}

function formatEarliest(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '时间待确认';
  return new Intl.DateTimeFormat('zh-CN', {
    timeZone: 'Asia/Shanghai', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).format(date) + '（北京时间）';
}

function Stat({ label, value, ratingStar }: { label: string; value: string; ratingStar?: boolean }) {
  const styles = useStyles();
  const featureColors = useFeatureColors();
  return (
    <ContentSurface style={styles.stat}>
      <Text dynamicTypeRamp="footnote" style={styles.caption}>{label}</Text>
      <View style={styles.inline}>
        {ratingStar && <Star size={16} color={featureColors.ratingStar} fill={featureColors.ratingStar} strokeWidth={2} accessible={false} />}
        <Text dynamicTypeRamp="title3" style={styles.statValue}>{value}</Text>
      </View>
    </ContentSurface>
  );
}

function FeedbackCard({ feedback }: { feedback: CompanionFeedback }) {
  const styles = useStyles();
  const palette = usePalette();
  return (
    <ContentSurface style={styles.messageCard}>
      <View style={styles.inline}>
        <View style={styles.symbol}><User size={18} color={palette.subtleForeground} strokeWidth={2} accessible={false} /></View>
        <View style={styles.feedbackAuthor}>
          <Text dynamicTypeRamp="headline" style={styles.heading}>{feedback.author}</Text>
          <Text dynamicTypeRamp="footnote" style={styles.caption}>{feedback.context}</Text>
        </View>
      </View>
      <Text dynamicTypeRamp="subheadline" style={styles.secondary}>{feedback.message}</Text>
    </ContentSurface>
  );
}

const useStyles = createStyles(palette => ({
  page: { flex: 1, width: '100%', maxWidth: 680, alignSelf: 'center' },
  header: { minHeight: 64, paddingHorizontal: 16, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  headerActions: { flexDirection: 'row', gap: 6 },
  iconButton: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  retryButton: { width: 44, height: 44, paddingHorizontal: 0, paddingVertical: 0 },
  scroll: { flex: 1 },
  content: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 20, gap: 18 },
  portraitFrame: { aspectRatio: 4 / 3, maxHeight: 370, borderRadius: 24, overflow: 'hidden', backgroundColor: palette.fill },
  availability: { position: 'absolute', top: 12, right: 12, maxWidth: '85%', flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 18, backgroundColor: palette.surface },
  availabilityDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: palette.primary },
  identity: { gap: 4 },
  identityHeading: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  name: { ...Typography.title1, color: palette.foreground, flexShrink: 1 },
  tag: { ...Typography.footnote, color: palette.subtleForeground, backgroundColor: palette.fill, borderRadius: 18, paddingHorizontal: 10, paddingVertical: 5, flexShrink: 1 },
  secondary: { ...Typography.subhead, color: palette.subtleForeground },
  caption: { ...Typography.footnote, color: palette.mutedForeground, flexShrink: 1 },
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  stat: { flexBasis: 124, flexGrow: 1, borderRadius: 18, alignItems: 'center', justifyContent: 'center', padding: 12, gap: 4 },
  statValue: { ...Typography.title3, color: palette.foreground, flexShrink: 1, textAlign: 'center' },
  section: { gap: 8 },
  sectionTitle: { ...Typography.title2, color: palette.foreground },
  sectionHeading: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', gap: 8 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  messageCard: { padding: 14, borderRadius: 20, gap: 8 },
  symbol: { width: 36, height: 36, borderRadius: 18, backgroundColor: palette.muted, alignItems: 'center', justifyContent: 'center' },
  heading: { ...Typography.headline, color: palette.foreground, flexShrink: 1 },
  feedbackAuthor: { flex: 1 },
  footer: { paddingHorizontal: 16, paddingVertical: 8, gap: 6, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: palette.border },
  footerActions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  chatButton: { minWidth: 52, flexDirection: 'column', paddingHorizontal: 14, paddingVertical: 6, gap: 2 },
  actionLabel: { ...Typography.footnoteEmphasized, color: palette.foreground },
  bookTarget: { flexGrow: 1 },
  unavailable: { marginHorizontal: 16, padding: 16 },
}));
