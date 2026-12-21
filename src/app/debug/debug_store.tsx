import { Stack } from 'expo-router';
import { ChevronDown, ChevronUp, CircleUserRound, Eye, EyeOff, Info, KeyRound, RefreshCw, Trash2 } from 'lucide-react-native';
import { useState } from 'react';
import { Alert, RefreshControl, ScrollView, Text, TouchableOpacity, View } from 'react-native';

import { StorageAction, StorageCard, StorageInfoRow } from '@/components/debug/storage-card';
import { MonospaceFont, Typography } from '@/constants/typography';
import { SESSION_KEY, TOKEN_KEY, useStorageDebug, type StorageKey } from '@/features/debug/use-storage-debug';
import { createStyles, usePalette } from '@/hooks/use-theme';
import { redirectToError } from '@/utils/redirect-to-error';

export default function StorageDebugPage() {
  const styles = useStyles();
  const palette = usePalette();
  const { data, session, loading, refresh, remove, clearAll } = useStorageDebug(redirectToError);
  const [showToken, setShowToken] = useState(false);
  const [expanded, setExpanded] = useState(true);
  const roles = Array.isArray(session.info?.roles) ? session.info.roles : [];
  const role = roles.find(item => item.id === session.info?.currentRoleId);
  const user = session.info?.user;
  const Chevron = expanded ? ChevronUp : ChevronDown;

  function confirmDelete(key: StorageKey, title: string) {
    Alert.alert('删除确认', `确定删除 ${title} 吗？`, [
      { text: '关闭', style: 'cancel' },
      { text: '删除', style: 'destructive', onPress: () => void remove(key) },
    ]);
  }

  function confirmClear() {
    Alert.alert('清空全部数据', '确定退出登录并清空所有认证信息吗？', [
      { text: '关闭', style: 'cancel' },
      {
        text: '确认清空',
        style: 'destructive',
        onPress: async () => {
          if (!await clearAll()) return;
          setShowToken(false);
          setExpanded(true);
          Alert.alert('完成', '认证信息已清空');
        },
      },
    ]);
  }

  return (
    <View style={styles.screen}>
      <Stack.Screen
        options={{
          title: '本地存储调试',
          headerShown: true,
          headerStyle: { backgroundColor: palette.screen },
          headerTintColor: palette.foreground,
          headerTitleStyle: { fontWeight: '700' },
        }}
      />
      <View style={styles.header}>
        <View>
          <Text dynamicTypeRamp="title1" style={styles.title}>Storage Debug</Text>
          <Text dynamicTypeRamp="caption1" style={styles.caption}>SecureStore 本地存储调试</Text>
        </View>
        <TouchableOpacity accessibilityLabel="刷新存储信息" style={styles.refreshButton} onPress={refresh} disabled={loading}>
          <RefreshCw size={20} color={palette.primaryForeground} strokeWidth={2} accessible={false} />
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.fill}
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={refresh} />}
      >
        <View style={styles.stats}>
          <View style={styles.stat}>
            <Text dynamicTypeRamp="title1" style={styles.title}>{[data.token, data.session].filter(Boolean).length}</Text>
            <Text dynamicTypeRamp="caption1" style={styles.caption}>已存储项目</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.stat}>
            <Text dynamicTypeRamp="title1" style={styles.title}>2</Text>
            <Text dynamicTypeRamp="caption1" style={styles.caption}>认证存储 Key</Text>
          </View>
        </View>

        <View style={styles.section}>
          <Text dynamicTypeRamp="title2" style={styles.sectionTitle}>用户会话信息</Text>
          <View style={styles.infoCard}>
            <StorageInfoRow label="用户 ID" value={user?.id ?? '--'} />
            <StorageInfoRow label="用户昵称" value={user?.nickname ?? '--'} />
            <StorageInfoRow label="角色数量" value={String(roles.length)} />
            <StorageInfoRow label="当前角色" value={role?.name ?? '--'} />
            <StorageInfoRow label="基础资料" value={user?.profileCompleted ? '已完成' : '未完成'} />
            <StorageInfoRow label="兴趣标签" value={user?.interestsCompleted ? '已完成' : '未完成'} />
          </View>
        </View>

        <StorageCard
          title="Access Token"
          icon={KeyRound}
          storageKey={TOKEN_KEY}
          exists={!!data.token}
          actions={(
            <>
              <StorageAction
                title={showToken ? '隐藏' : '显示'}
                icon={showToken ? EyeOff : Eye}
                onPress={() => setShowToken(!showToken)}
                disabled={!data.token}
              />
              <StorageAction
                title="删除"
                icon={Trash2}
                danger
                onPress={() => confirmDelete(TOKEN_KEY, 'Access Token')}
                disabled={!data.token}
              />
            </>
          )}
        >
          <Text dynamicTypeRamp="subheadline" style={styles.tokenValue} selectable>
            {!data.token ? '暂无 Token' : showToken ? data.token : '••••••••••••••••••••••••'}
          </Text>
        </StorageCard>

        <StorageCard
          title="Auth Session"
          icon={CircleUserRound}
          iconSize={21}
          storageKey={SESSION_KEY}
          exists={!!data.session}
          actions={(
            <StorageAction
              title="删除 Session"
              icon={Trash2}
              danger
              onPress={() => confirmDelete(SESSION_KEY, 'Auth Session')}
              disabled={!data.session}
            />
          )}
        >
          <TouchableOpacity style={styles.sessionToggle} onPress={() => setExpanded(!expanded)}>
            <Text dynamicTypeRamp="subheadline" style={styles.actionLabel}>
              {expanded ? '收起完整数据' : '查看完整数据'}
            </Text>
            <Chevron size={18} color={palette.accent} strokeWidth={2} accessible={false} />
          </TouchableOpacity>
          {expanded && (
            <ScrollView horizontal nestedScrollEnabled style={styles.sessionJson}>
              <Text dynamicTypeRamp="caption1" style={styles.sessionJsonText} selectable>{session.text}</Text>
            </ScrollView>
          )}
        </StorageCard>

        <TouchableOpacity
          style={styles.clearAllButton}
          onPress={confirmClear}
          disabled={loading || (!data.token && !data.session)}
          activeOpacity={0.8}
        >
          <Trash2 size={19} color={palette.primaryForeground} strokeWidth={2} accessible={false} />
          <Text dynamicTypeRamp="headline" style={styles.clearAllLabel}>清空全部认证数据</Text>
        </TouchableOpacity>
        <View style={styles.note}>
          <Info size={16} color={palette.placeholder} strokeWidth={2} accessible={false} />
          <Text dynamicTypeRamp="footnote" style={styles.noteText}>
            清空认证数据将同时退出登录，并清除内存中的用户及角色状态。
            此功能仅建议在开发调试环境使用。
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}

const useStyles = createStyles(palette => ({
  screen: { flex: 1, backgroundColor: palette.screen },
  fill: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 20 },
  title: { ...Typography.title1, color: palette.foreground },
  caption: { ...Typography.caption1, marginTop: 4, color: palette.mutedForeground },
  refreshButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 12, backgroundColor: palette.accent },
  content: { paddingHorizontal: 20, paddingBottom: 40 },
  stats: { flexDirection: 'row', marginBottom: 24, padding: 20, borderRadius: 16, backgroundColor: palette.surface },
  stat: { flex: 1, alignItems: 'center' },
  statDivider: { width: 1, backgroundColor: palette.muted },
  section: { marginBottom: 24 },
  sectionTitle: { ...Typography.title2, marginBottom: 12, color: palette.foreground },
  infoCard: { paddingHorizontal: 16, borderRadius: 12, backgroundColor: palette.surface },
  tokenValue: { ...Typography.subhead, paddingVertical: 8, color: palette.subtleForeground },
  actionLabel: { ...Typography.subheadEmphasized, color: palette.selection },
  sessionToggle: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 12, borderRadius: 8, backgroundColor: palette.accentSubtle },
  sessionJson: { maxHeight: 288, marginTop: 12, padding: 12, borderRadius: 8, backgroundColor: palette.primary },
  sessionJsonText: { ...Typography.caption1, fontFamily: MonospaceFont, color: palette.primaryForeground },
  clearAllButton: { height: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 12, backgroundColor: palette.destructive },
  clearAllLabel: { ...Typography.headline, color: palette.primaryForeground },
  note: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, marginTop: 16, paddingHorizontal: 4 },
  noteText: { ...Typography.footnote, flex: 1, color: palette.mutedForeground },
}));
