import { router } from 'expo-router';
import { AudioLines, Calendar, ChevronRight, Gift, Server, Settings, Users } from 'lucide-react-native';
import { ScrollView, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { ProfileMenuGroup } from '@/components/profile/profile-menu-group';
import { ContentPressable } from '@/components/ui/common/content-surface';
import { GlassScreen } from '@/components/ui/common/glass-surface';
import { Avatar, AvatarImage } from '@/components/ui/gluestack/avatar';
import { DEFAULT_AVATAR_SOURCE } from '@/constants/avatar';
import { Typography } from '@/constants/typography';
import { createStyles, usePalette } from '@/hooks/use-theme';
import { useAuth } from '@/store/AuthContext';

export default function ProfileScreen() {
  const styles = useStyles();
  const palette = usePalette();
  const { user } = useAuth();
  const insets = useSafeAreaInsets();
  const { height, fontScale } = useWindowDimensions();
  const compact = height < 700;
  const name = user?.nickname.trim() || '个人中心';
  const profileAction = user?.profileCompleted ? '编辑个人资料' : '完善个人资料';

  const settings = [
    { label: '设置', icon: Settings, onPress: () => router.push('/settings') },
  ];
  if (__DEV__) {
    settings.push({ label: '本地存储调试', icon: Server, onPress: () => router.push('/debug/debug_store') });
  }

  return (
    <GlassScreen>
      <SafeAreaView style={styles.fill} edges={['top', 'left', 'right']}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[styles.content, { paddingBottom: 110 + insets.bottom }]}
        >
          <Text accessibilityRole="header" dynamicTypeRamp="largeTitle" style={styles.title}>我的</Text>
          <View style={[styles.groups, compact && styles.compactGroups]}>
            <ContentPressable
              accessibilityLabel={`${name}，${profileAction}`}
              onPress={() => router.push('/account/basic-info')}
              surfaceStyle={styles.profile}
            >
              <View style={[styles.identity, fontScale >= 1.5 && styles.stackedIdentity]}>
                <Avatar size="lg" style={styles.avatar}>
                  <AvatarImage source={user?.avatar ? { uri: user.avatar } : DEFAULT_AVATAR_SOURCE} alt="" accessible={false} />
                </Avatar>
                <View style={styles.profileCopy}>
                  <Text dynamicTypeRamp="title3" style={styles.name}>{name}</Text>
                  <Text dynamicTypeRamp="subheadline" style={styles.profileAction}>{profileAction}</Text>
                </View>
              </View>
              <ChevronRight size={17} strokeWidth={2} color={palette.mutedForeground} aria-hidden />
            </ContentPressable>

            <ProfileMenuGroup items={[
              { label: '联系人',    icon: Users, onPress: () => router.navigate('/contacts') },
              { label: '企业赠礼',  icon: Gift, onPress: () => router.navigate('/benefits') },
              { label: '预约',      icon: Calendar,onPress: () => router.navigate('/companions/booking/my_bookings') },
              { label: '录音',      icon: AudioLines,onPress:()=>router.navigate('/recorder/list') },
            ]} />
            <ProfileMenuGroup items={settings} />
          </View>
        </ScrollView>
      </SafeAreaView>
    </GlassScreen>
  );
}

const useStyles = createStyles(palette => ({
  fill: { flex: 1 },
  content: { paddingHorizontal: 18, paddingTop: 16, maxWidth: 640, width: '100%', alignSelf: 'center' },
  title: { ...Typography.largeTitle, color: palette.foreground, marginBottom: 12 },
  groups: { gap: 36 },
  compactGroups: { gap: 24 },
  profile: {
    flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, paddingVertical: 16,
    borderRadius: 26, borderCurve: 'continuous',
  },
  identity: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 12 },
  stackedIdentity: { flexDirection: 'column', alignItems: 'flex-start' },
  avatar: { overflow: 'hidden' },
  profileCopy: { flexShrink: 1, minWidth: 0, gap: 2 },
  name: { ...Typography.title3, color: palette.foreground },
  profileAction: { ...Typography.subhead, color: palette.mutedForeground },
}));
