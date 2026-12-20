import { MonospaceFont, Typography } from '@/constants/typography';
import { createStyles, usePalette } from '@/hooks/use-theme';
import { DIMMED_OPACITY, DISABLED_OPACITY } from '@/constants/interaction';

import { useCallback, useEffect, useState } from 'react';

import {
    Alert,
    Pressable,
    RefreshControl,
    ScrollView,
    Text,
    TouchableOpacity,
    View
} from 'react-native';

import {
  ChevronDown,
  ChevronUp,
  CircleUserRound,
  Eye,
  EyeOff,
  Info,
  KeyRound,
  RefreshCw,
  Trash2,
  type LucideIcon,
} from 'lucide-react-native';
import { Stack } from 'expo-router';
import { redirectToError } from '@/utils/redirect-to-error';
import * as SecureStore from 'expo-secure-store';

import { useAuth } from '@/store/AuthContext';

const TOKEN_KEY = 'access_token';
const SESSION_KEY = 'auth_session';

interface StorageData {
  token: string | null;
  session: string | null;
}

interface SessionInfo {
  user?: {
    id?: string;
    nickname?: string;
    profileCompleted?: boolean;
    interestsCompleted?: boolean;
    interests?: string[];
  };
  roles?: {
    id: string;
    name: string;
    description?: string;
  }[];
  currentRoleId?: string | null;
}

export default function StorageDebugPage() {
  const styles = useStyles();
  const palette = usePalette();
  const { logout } = useAuth();

  const [data, setData] = useState<StorageData>({
    token: null,
    session: null,
  });

  const [loading, setLoading] = useState(true);
  const [showToken, setShowToken] = useState(false);
  const [expanded, setExpanded] = useState(true);

  // 读取 SecureStore
  const readStorage = useCallback(() => (
    Promise.all([
      SecureStore.getItemAsync(TOKEN_KEY),
      SecureStore.getItemAsync(SESSION_KEY),
    ])
      .then(([token, session]) => setData({ token, session }))
      .catch(() => {
        redirectToError();
      })
      .finally(() => setLoading(false))
  ), []);

  const loadStorage = useCallback(() => {
    setLoading(true);
    return readStorage();
  }, [readStorage]);

  useEffect(() => {
    readStorage();
  }, [readStorage]);

  // 解析 Session
  const sessionInfo: SessionInfo | null = (() => {
    try {
      return data.session ? JSON.parse(data.session) : null;
    } catch {
      return null;
    }
  })();

  // JSON 格式化
  const formatJSON = (value: string | null) => {
    if (!value) return '暂无数据';

    try {
      return JSON.stringify(JSON.parse(value), null, 2);
    } catch {
      return value;
    }
  };

  // 删除指定 Key
  const deleteItem = (key: string, title: string) => {
    Alert.alert(
      '删除确认',
      `确定删除 ${title} 吗？`,
      [
        { text: '关闭', style: 'cancel' },
        {
          text: '删除',
          style: 'destructive',
          onPress: async () => {
            try {
              await SecureStore.deleteItemAsync(key);
              await loadStorage();
            } catch {
              redirectToError();
            }
          },
        },
      ],
    );
  };

  // 清空全部认证数据
  const clearAll = () => {
    Alert.alert(
      '清空全部数据',
      '确定退出登录并清空所有认证信息吗？',
      [
        { text: '关闭', style: 'cancel' },
        {
          text: '确认清空',
          style: 'destructive',
          onPress: async () => {
            setLoading(true);

            try {
              await logout();

              setData({
                token: null,
                session: null,
              });

              setShowToken(false);
              setExpanded(true);

              Alert.alert('完成', '认证信息已清空');
            } catch {
              redirectToError();
            } finally {
              setLoading(false);
            }
          },
        },
      ],
    );
  };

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

      {/* 标题 */}
      <View style={styles.header}>
        <View>
          <Text dynamicTypeRamp="title1" style={styles.title}>
            Storage Debug
          </Text>
          <Text dynamicTypeRamp="caption1" style={styles.caption}>
            SecureStore 本地存储调试
          </Text>
        </View>

        <TouchableOpacity
          style={styles.refreshButton}
          onPress={loadStorage}
          disabled={loading}
        >
          <RefreshCw size={20} color={palette.primaryForeground} strokeWidth={2} accessible={false} />
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.fill}
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={loading}
            onRefresh={loadStorage}
          />
        }
      >
        {/* 统计信息 */}
        <View style={styles.stats}>
          <View style={styles.stat}>
            <Text dynamicTypeRamp="title1" style={styles.title}>
              {[data.token, data.session].filter(Boolean).length}
            </Text>
            <Text dynamicTypeRamp="caption1" style={styles.caption}>
              已存储项目
            </Text>
          </View>

          <View style={styles.statDivider} />

          <View style={styles.stat}>
            <Text dynamicTypeRamp="title1" style={styles.title}>
              2
            </Text>
            <Text dynamicTypeRamp="caption1" style={styles.caption}>
              认证存储 Key
            </Text>
          </View>
        </View>

        {/* 用户会话信息 */}
        <View style={styles.section}>
          <Text dynamicTypeRamp="title2" style={styles.sectionTitle}>
            用户会话信息
          </Text>

          <View style={styles.infoCard}>
            <InfoRow label="用户 ID" value={sessionInfo?.user?.id ?? '--'} />
            <InfoRow label="用户昵称" value={sessionInfo?.user?.nickname ?? '--'} />
            <InfoRow
              label="角色数量"
              value={String(sessionInfo?.roles?.length ?? 0)}
            />
            <InfoRow
              label="当前角色"
              value={
                sessionInfo?.roles?.find(
                  role => role.id === sessionInfo.currentRoleId,
                )?.name ?? '--'
              }
            />
            <InfoRow
              label="基础资料"
              value={sessionInfo?.user?.profileCompleted ? '已完成' : '未完成'}
            />
            <InfoRow
              label="兴趣标签"
              value={sessionInfo?.user?.interestsCompleted ? '已完成' : '未完成'}
            />
          </View>
        </View>

        {/* Access Token */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <View style={styles.sectionHeading}>
              <KeyRound size={20} color={palette.accent} strokeWidth={2} accessible={false} />
              <Text dynamicTypeRamp="headline" style={styles.sectionHeadingLabel}>
                Access Token
              </Text>
            </View>

            <StatusTag exists={!!data.token} />
          </View>

          <View style={styles.card}>
            <Text dynamicTypeRamp="caption1" style={styles.storageKey}>
              {TOKEN_KEY}
            </Text>

            <Text dynamicTypeRamp="subheadline" style={styles.tokenValue}
              selectable
            >
              {!data.token
                ? '暂无 Token'
                : showToken
                  ? data.token
                  : '••••••••••••••••••••••••'}
            </Text>

            <View style={styles.actions}>
              <ActionButton
                title={showToken ? '隐藏' : '显示'}
                icon={showToken ? EyeOff : Eye}
                onPress={() => setShowToken(!showToken)}
                disabled={!data.token}
              />

              <ActionButton
                title="删除"
                icon={Trash2}
                danger
                onPress={() => deleteItem(TOKEN_KEY, 'Access Token')}
                disabled={!data.token}
              />
            </View>
          </View>
        </View>

        {/* Auth Session */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <View style={styles.sectionHeading}>
              <CircleUserRound
                size={21}
                color={palette.accent}
                strokeWidth={2}
                accessible={false}
              />
              <Text dynamicTypeRamp="headline" style={styles.sectionHeadingLabel}>
                Auth Session
              </Text>
            </View>

            <StatusTag exists={!!data.session} />
          </View>

          <View style={styles.card}>
            <Text dynamicTypeRamp="caption1" style={styles.storageKey}>
              {SESSION_KEY}
            </Text>

            <TouchableOpacity
              style={styles.sessionToggle}
              onPress={() => setExpanded(!expanded)}
            >
              <Text dynamicTypeRamp="subheadline" style={styles.actionLabel}>
                {expanded ? '收起完整数据' : '查看完整数据'}
              </Text>

              {expanded ? (
                <ChevronUp size={18} color={palette.accent} strokeWidth={2} accessible={false} />
              ) : (
                <ChevronDown size={18} color={palette.accent} strokeWidth={2} accessible={false} />
              )}
            </TouchableOpacity>

            {expanded && (
              <ScrollView
                horizontal
                nestedScrollEnabled
                style={styles.sessionJson}
              >
                <Text dynamicTypeRamp="caption1" style={styles.sessionJsonText}
                  selectable
                >
                  {formatJSON(data.session)}
                </Text>
              </ScrollView>
            )}

            <View style={styles.actions}>
              <ActionButton
                title="删除 Session"
                icon={Trash2}
                danger
                onPress={() => deleteItem(SESSION_KEY, 'Auth Session')}
                disabled={!data.session}
              />
            </View>
          </View>
        </View>

        {/* 清空全部 */}
        <TouchableOpacity
          style={styles.clearAllButton}
          onPress={clearAll}
          disabled={loading || (!data.token && !data.session)}
          activeOpacity={0.8}
        >
          <Trash2 size={19} color={palette.primaryForeground} strokeWidth={2} accessible={false} />
          <Text dynamicTypeRamp="headline" style={styles.clearAllLabel}>
            清空全部认证数据
          </Text>
        </TouchableOpacity>

        <View style={styles.note}>
          <Info
            size={16}
            color={palette.placeholder}
            strokeWidth={2}
            accessible={false}
          />
          <Text dynamicTypeRamp="footnote" style={styles.noteText}>
            清空认证数据将同时退出登录，并清除内存中的用户及角色状态。
            此功能仅建议在开发调试环境使用。
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}

// 状态标签
function StatusTag({ exists }: { exists: boolean }) {
  const styles = useStyles();
  return (
    <View style={styles.tag}>
      <Text dynamicTypeRamp="caption1" style={[styles.tagLabel, exists && styles.tagLabelStored]}>
        {exists ? '已存储' : '不存在'}
      </Text>
    </View>
  );
}

// 信息行
function InfoRow({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  const styles = useStyles();
  return (
    <View style={styles.infoRow}>
      <Text dynamicTypeRamp="subheadline" style={styles.infoLabel}>{label}</Text>
      <Text dynamicTypeRamp="subheadline" style={styles.infoValue}>
        {value}
      </Text>
    </View>
  );
}

// 操作按钮
function ActionButton({
  title,
  icon,
  onPress,
  danger = false,
  disabled = false,
}: {
  title: string;
  icon: LucideIcon;
  onPress: () => void;
  danger?: boolean;
  disabled?: boolean;
}) {
  const styles = useStyles();
  const palette = usePalette();
  const Icon = icon;
  return (
    <Pressable
      accessibilityRole="button"
      style={({ pressed }) => [styles.actionButton, pressed && styles.actionButtonPressed]}
      onPress={onPress}
      disabled={disabled}
    >
      <Icon
        size={16}
        color={danger ? palette.destructive : palette.accent}
        strokeWidth={2}
        accessible={false}
      />
      <Text dynamicTypeRamp="subheadline" style={[styles.actionLabel, danger && styles.actionLabelDanger, disabled && styles.actionLabelDisabled]}>
        {title}
      </Text>
    </Pressable>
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
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  sectionHeading: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  sectionHeadingLabel: { ...Typography.headline, color: palette.foreground },
  tag: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 6, backgroundColor: palette.muted },
  tagLabel: { ...Typography.caption1Emphasized, color: palette.mutedForeground },
  tagLabelStored: { color: palette.success },
  infoCard: { paddingHorizontal: 16, borderRadius: 12, backgroundColor: palette.surface },
  infoRow: { minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: 1, borderBottomColor: palette.border },
  infoLabel: { ...Typography.subhead, color: palette.mutedForeground },
  infoValue: { ...Typography.subheadEmphasized, maxWidth: '65%', textAlign: 'right', color: palette.subtleForeground },
  card: { padding: 16, borderRadius: 12, backgroundColor: palette.surface },
  storageKey: { ...Typography.caption1, marginBottom: 12, fontFamily: MonospaceFont, color: palette.mutedForeground },
  tokenValue: { ...Typography.subhead, paddingVertical: 8, color: palette.subtleForeground },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', marginTop: 12, paddingTop: 8, borderTopWidth: 1, borderTopColor: palette.border },
  actionButton: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8 },
  actionButtonPressed: { opacity: DIMMED_OPACITY, backgroundColor: palette.muted },
  actionLabel: { ...Typography.subheadEmphasized, color: palette.selection },
  actionLabelDanger: { color: palette.destructive },
  actionLabelDisabled: { opacity: DISABLED_OPACITY },
  sessionToggle: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 12, borderRadius: 8, backgroundColor: palette.accentSubtle },
  sessionJson: { maxHeight: 288, marginTop: 12, padding: 12, borderRadius: 8, backgroundColor: palette.primary },
  sessionJsonText: { ...Typography.caption1, fontFamily: MonospaceFont, color: palette.primaryForeground },
  clearAllButton: { height: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 12, backgroundColor: palette.destructive },
  clearAllLabel: { ...Typography.headline, color: palette.primaryForeground },
  note: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, marginTop: 16, paddingHorizontal: 4 },
  noteText: { ...Typography.footnote, flex: 1, color: palette.mutedForeground },
}));
