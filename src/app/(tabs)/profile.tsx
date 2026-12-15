import { ContentPressable, ContentSurface } from '@/components/content-surface';
import { GlassPressable, GlassScreen } from '@/components/glass-surface';
import { DEFAULT_AVATAR_SOURCE } from '@/constants/avatar';
import { createStyles, usePalette } from '@/hooks/use-theme';
import { Typography } from '@/constants/typography';
import { useAuth } from '@/store/AuthContext';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Image, ScrollView, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

export default function ProfileScreen() {
  const styles = useStyles();
  const palette = usePalette();
  const { user } = useAuth();
  const insets = useSafeAreaInsets();
  // Both are optional at sign-up, so this is where people come back to fill them in.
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
            <Ionicons name="settings-outline" size={20} color={palette.subtleForeground} accessible={false} />
          </GlassPressable>
        </View>
        <ContentSurface style={styles.profile}>
          <View style={styles.avatar}>
            <Image source={user?.avatar ? { uri: user.avatar } : DEFAULT_AVATAR_SOURCE} style={styles.avatarImage} />
          </View>
          <Text dynamicTypeRamp="title2" style={styles.name}>{user?.nickname || '个人中心'}</Text>
        </ContentSurface>
        <Text dynamicTypeRamp="footnote" style={styles.sectionTitle}>我的资料</Text>
        <ContentPressable accessibilityLabel={`个人资料，${profileSummary}`} onPress={() => router.push('/(auth)/basic-info')} surfaceStyle={styles.row}>
          <View style={styles.icon}><Ionicons name="person-outline" size={22} color={palette.accent} /></View>
          <View style={styles.rowContent}><Text dynamicTypeRamp="headline" style={styles.rowTitle}>个人资料</Text><Text dynamicTypeRamp="subheadline" style={styles.description}>{profileSummary}</Text></View>
          <Ionicons name="chevron-forward" size={17} color={palette.mutedForeground} />
        </ContentPressable>
        <ContentPressable accessibilityLabel={`兴趣，${interestsSummary}`} onPress={() => router.push('/(auth)/interests')} style={styles.nextRow} surfaceStyle={styles.row}>
          <View style={styles.icon}><Ionicons name="heart-outline" size={22} color={palette.accent} /></View>
          <View style={styles.rowContent}><Text dynamicTypeRamp="headline" style={styles.rowTitle}>兴趣</Text><Text dynamicTypeRamp="subheadline" numberOfLines={2} style={styles.description}>{interestsSummary}</Text></View>
          <Ionicons name="chevron-forward" size={17} color={palette.mutedForeground} />
        </ContentPressable>
        <Text dynamicTypeRamp="footnote" style={[styles.sectionTitle, styles.laterSectionTitle]}>我的空间</Text>
        <ContentPressable accessibilityLabel="联系人" onPress={() => router.navigate('/contacts')} surfaceStyle={styles.row}>
          <View style={styles.icon}><Ionicons name="people-outline" size={22} color={palette.accent} /></View>
          <View style={styles.rowContent}><Text dynamicTypeRamp="headline" style={styles.rowTitle}>联系人</Text><Text dynamicTypeRamp="subheadline" style={styles.description}>查找和管理联系人</Text></View>
          <Ionicons name="chevron-forward" size={17} color={palette.mutedForeground} />
        </ContentPressable>
        <ContentPressable accessibilityLabel="权益" onPress={() => router.navigate('/benefits')} style={styles.nextRow} surfaceStyle={styles.row}>
          <View style={styles.icon}><Ionicons name="gift-outline" size={22} color={palette.accent} /></View>
          <View style={styles.rowContent}><Text dynamicTypeRamp="headline" style={styles.rowTitle}>权益</Text><Text dynamicTypeRamp="subheadline" style={styles.description}>查看专属服务与权益</Text></View>
          <Ionicons name="chevron-forward" size={17} color={palette.mutedForeground} />
        </ContentPressable>
        <ContentSurface style={[styles.row, styles.nextRow]}>
          <View style={styles.icon}>
            <Ionicons name="calendar-outline" size={22} color={palette.accent} accessible={false} />
          </View>
          <View style={styles.rowContent}>
            <Text dynamicTypeRamp="headline" style={styles.rowTitle}>预约</Text>
          </View>
        </ContentSurface>
        <ContentPressable accessibilityLabel="记录" onPress={() => router.push('/recorder/list')} surfaceStyle={styles.row} style={styles.nextRow}>
          <View style={styles.icon}><Ionicons name="mic-outline" size={22} color={palette.accent} /></View>
          <View style={styles.rowContent}><Text dynamicTypeRamp="headline" style={styles.rowTitle}>我的录音</Text><Text dynamicTypeRamp="subheadline" style={styles.description}>查看和管理已完成的录音</Text></View>
          <Ionicons name="chevron-forward" size={17} color={palette.mutedForeground} />
        </ContentPressable>
        {__DEV__ && <>
          <Text dynamicTypeRamp="footnote" style={[styles.sectionTitle, styles.laterSectionTitle]}>开发调试</Text>
          <ContentPressable onPress={() => router.push('/debug/debug_store')} surfaceStyle={styles.row}>
            <View style={styles.icon}><Ionicons name="server-outline" size={22} color={palette.accent} /></View>
            <View style={styles.rowContent}><Text dynamicTypeRamp="headline" style={styles.rowTitle}>本地存储调试</Text><Text dynamicTypeRamp="subheadline" style={styles.description}>查看 SecureStore 数据及清理存储</Text></View>
            <Ionicons name="chevron-forward" size={17} color={palette.mutedForeground} />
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
  avatar: { width: 80, height: 80, borderRadius: 40, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', borderWidth: 3, borderColor: palette.surface, backgroundColor: palette.accentSubtle },
  avatarImage: { width: 80, height: 80 },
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
