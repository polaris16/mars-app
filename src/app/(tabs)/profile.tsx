import { ContentPressable, ContentSurface } from '@/components/ui/common/content-surface';
import { GlassPressable, GlassScreen } from '@/components/ui/common/glass-surface';
import { Avatar, AvatarImage } from '@/components/ui/gluestack/avatar';
import { DEFAULT_AVATAR_SOURCE } from '@/constants/avatar';
import { createStyles, usePalette } from '@/hooks/use-theme';
import { Typography } from '@/constants/typography';
import { useAuth } from '@/store/AuthContext';
import { Calendar, ChevronRight, Gift, Heart, Mic, Server, Settings, User, Users } from 'lucide-react-native';
import { router } from 'expo-router';
import { ScrollView, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

export default function ProfileScreen() {
  const styles = useStyles();
  const palette = usePalette();
  const { user } = useAuth();
  const insets = useSafeAreaInsets();
  const profileSummary = user?.profileCompleted ? '姓名、性别和出生日期' : '还没有填写';
  const interestsSummary = user?.interests?.length ? user.interests.join('、') : user?.interestsCompleted ? '已选择' : '还没有选择';
  return <GlassScreen>
    <SafeAreaView style={styles.fill} edges={['top', 'left', 'right']}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={[styles.content, { paddingBottom: 110 + insets.bottom }]}>
        <View style={styles.titleRow}>
          <View style={styles.titleCopy}>
            <Text accessibilityRole="header" dynamicTypeRamp="largeTitle" style={styles.title}>我的</Text>
            <Text dynamicTypeRamp="subheadline" style={styles.subtitle}>管理你的个人资料</Text>
          </View>
          <GlassPressable
            accessibilityLabel="设置"
            onPress={() => router.push('/settings')}
            surfaceStyle={styles.settingsButton}
          >
            <Settings size={20} color={palette.subtleForeground} strokeWidth={2} accessible={false} />
          </GlassPressable>
        </View>
        <ContentSurface style={styles.profile}>
          <Avatar size="xl" style={styles.avatar}>
            <AvatarImage source={user?.avatar ? { uri: user.avatar } : DEFAULT_AVATAR_SOURCE} alt={user?.nickname || '用户头像'} />
          </Avatar>
          <Text dynamicTypeRamp="title2" style={styles.name}>{user?.nickname || '个人中心'}</Text>
        </ContentSurface>
        <Text dynamicTypeRamp="footnote" style={styles.sectionTitle}>我的资料</Text>
        <ContentPressable accessibilityLabel={`个人资料，${profileSummary}`} onPress={() => router.push('/account/basic-info')} surfaceStyle={styles.row}>
          <View style={styles.icon}><User size={22} color={palette.accent} strokeWidth={2} accessible={false} /></View>
          <View style={styles.rowContent}><Text dynamicTypeRamp="headline" style={styles.rowTitle}>个人资料</Text><Text dynamicTypeRamp="subheadline" style={styles.description}>{profileSummary}</Text></View>
          <ChevronRight size={17} color={palette.mutedForeground} strokeWidth={2} accessible={false} />
        </ContentPressable>
        <ContentPressable accessibilityLabel={`兴趣，${interestsSummary}`} onPress={() => router.push('/account/interests')} style={styles.nextRow} surfaceStyle={styles.row}>
          <View style={styles.icon}><Heart size={22} color={palette.accent} strokeWidth={2} accessible={false} /></View>
          <View style={styles.rowContent}><Text dynamicTypeRamp="headline" style={styles.rowTitle}>兴趣</Text><Text dynamicTypeRamp="subheadline" numberOfLines={2} style={styles.description}>{interestsSummary}</Text></View>
          <ChevronRight size={17} color={palette.mutedForeground} strokeWidth={2} accessible={false} />
        </ContentPressable>
        <Text dynamicTypeRamp="footnote" style={[styles.sectionTitle, styles.laterSectionTitle]}>我的空间</Text>
        <ContentPressable accessibilityLabel="联系人" onPress={() => router.navigate('/contacts')} surfaceStyle={styles.row}>
          <View style={styles.icon}><Users size={22} color={palette.accent} strokeWidth={2} accessible={false} /></View>
          <View style={styles.rowContent}><Text dynamicTypeRamp="headline" style={styles.rowTitle}>联系人</Text><Text dynamicTypeRamp="subheadline" style={styles.description}>查找和管理联系人</Text></View>
          <ChevronRight size={17} color={palette.mutedForeground} strokeWidth={2} accessible={false} />
        </ContentPressable>
        <ContentPressable accessibilityLabel="礼遇" onPress={() => router.navigate('/benefits')} style={styles.nextRow} surfaceStyle={styles.row}>
          <View style={styles.icon}><Gift size={22} color={palette.accent} strokeWidth={2} accessible={false} /></View>
          <View style={styles.rowContent}><Text dynamicTypeRamp="headline" style={styles.rowTitle}>礼遇</Text><Text dynamicTypeRamp="subheadline" style={styles.description}>企业赠礼</Text></View>
          <ChevronRight size={17} color={palette.mutedForeground} strokeWidth={2} accessible={false} />
        </ContentPressable>
        <ContentSurface style={[styles.row, styles.nextRow]}>
          <View style={styles.icon}>
            <Calendar size={22} color={palette.accent} strokeWidth={2} accessible={false} />
          </View>
          <View style={styles.rowContent}>
            <Text dynamicTypeRamp="headline" style={styles.rowTitle}>预约</Text>
          </View>
        </ContentSurface>
        <ContentPressable accessibilityLabel="记录" onPress={() => router.push('/recorder/list')} surfaceStyle={styles.row} style={styles.nextRow}>
          <View style={styles.icon}><Mic size={22} color={palette.accent} strokeWidth={2} accessible={false} /></View>
          <View style={styles.rowContent}><Text dynamicTypeRamp="headline" style={styles.rowTitle}>我的录音</Text><Text dynamicTypeRamp="subheadline" style={styles.description}>查看和管理已完成的录音</Text></View>
          <ChevronRight size={17} color={palette.mutedForeground} strokeWidth={2} accessible={false} />
        </ContentPressable>
        {__DEV__ && <>
          <Text dynamicTypeRamp="footnote" style={[styles.sectionTitle, styles.laterSectionTitle]}>开发调试</Text>
          <ContentPressable onPress={() => router.push('/debug/debug_store')} surfaceStyle={styles.row}>
            <View style={styles.icon}><Server size={22} color={palette.accent} strokeWidth={2} accessible={false} /></View>
            <View style={styles.rowContent}><Text dynamicTypeRamp="headline" style={styles.rowTitle}>本地存储调试</Text><Text dynamicTypeRamp="subheadline" style={styles.description}>查看 SecureStore 数据及清理存储</Text></View>
            <ChevronRight size={17} color={palette.mutedForeground} strokeWidth={2} accessible={false} />
          </ContentPressable>
        </>}
      </ScrollView>
    </SafeAreaView>
  </GlassScreen>;
}

const useStyles = createStyles(palette => ({
  fill: { flex: 1 },
  content: { paddingHorizontal: 20, paddingTop: 16, maxWidth: 640, width: '100%', alignSelf: 'center' },
  title: { ...Typography.largeTitle, color: palette.foreground },
  titleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 28 },
  titleCopy: { flex: 1, minWidth: 0 },
  settingsButton: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  subtitle: { ...Typography.subhead, marginTop: 6, color: palette.mutedForeground },
  profile: { padding: 28, alignItems: 'center', marginBottom: 30, borderRadius: 28 },
  avatar: { overflow: 'hidden', borderWidth: 3, borderColor: palette.surface },
  name: { ...Typography.title2, marginTop: 16, color: palette.foreground, textAlign: 'center' },
  description: { ...Typography.subhead, color: palette.mutedForeground },
  sectionTitle: { ...Typography.footnoteEmphasized, color: palette.mutedForeground, marginBottom: 12 },
  laterSectionTitle: { marginTop: 28 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 18, borderRadius: 22 },
  nextRow: { marginTop: 12 },
  rowContent: { flex: 1, gap: 4 },
  rowTitle: { ...Typography.headline, color: palette.foreground },
  icon: { width: 44, height: 44, borderRadius: 14, backgroundColor: palette.accentSubtle, alignItems: 'center', justifyContent: 'center' },
}));
