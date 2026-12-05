import { Palette } from '@/constants/colors';
import { DIMMED_OPACITY } from '@/constants/interaction';
import { Typography } from '@/constants/typography';
import { GlassScreen } from '@/components/glass-surface';
import { ContentPressable } from '@/components/content-surface';
import { DarkButton } from '@/components/dark-button';
import { OnboardingActionBar } from '@/components/onboarding-action-bar';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';

import { useAuth } from '@/store/AuthContext';
import { getInterests, updateMyInterests } from '@/services/userService';
import type { InterestOption } from '@/types/user';

const MIN_SELECTION = 3;
const MAX_SELECTION = 5;

export default function InterestsScreen() {
  const { user, roles, completeInterests } = useAuth();
  const [interestOptions, setInterestOptions] = useState<InterestOption[]>([]);
  const [selectedInterestIds, setSelectedInterestIds] = useState<number[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    getInterests()
      .then(options => {
        if (!active) return;
        const sortedOptions = [...options].sort((a, b) => a.sort_order - b.sort_order);
        setInterestOptions(sortedOptions);
        const existingNames = user?.interests ?? [];
        setSelectedInterestIds(sortedOptions
          .filter(option => existingNames.includes(option.name))
          .map(option => option.id));
      })
      .catch(error => {
        if (!active) return;
        setLoadError(error instanceof Error ? error.message : '兴趣列表加载失败，请重试。');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => { active = false; };
  }, [reloadKey, user?.interests]);

  const selectedCount = selectedInterestIds.length;
  const minSelection = Math.min(MIN_SELECTION, interestOptions.length || MIN_SELECTION);
  const maxSelection = Math.min(MAX_SELECTION, interestOptions.length || MAX_SELECTION);

  const canContinue =
    selectedCount >= minSelection &&
    selectedCount <= maxSelection &&
    interestOptions.length > 0 &&
    !submitting &&
    !loading &&
    !loadError;

  // 切换兴趣标签
  function toggleInterest(id: number) {
    setSelectedInterestIds(current => {
      // 已选中：取消选择
      if (current.includes(id)) {
        return current.filter(item => item !== id);
      }

      // 最多选择 5 个
      if (current.length >= maxSelection) {
        return current;
      }

      // 添加标签
      return [...current, id];
    });
  }

  // 提交兴趣设置
  async function handleComplete() {
    if (!canContinue) return;

    try {
      setSubmitting(true);

      await updateMyInterests({ interest_ids: selectedInterestIds });
      completeInterests(interestOptions
        .filter(option => selectedInterestIds.includes(option.id))
        .map(option => option.name));

      // 根据角色数量决定下一步
      if (roles.length > 1) {
        router.replace('/(auth)/role-select');
      } else {
        router.replace('/(tabs)');
      }
    } catch (error) {
      console.error('保存兴趣标签失败:', error);
      Alert.alert('保存失败', error instanceof Error ? error.message : '请稍后重试。');
      setSubmitting(false);
    }
  }

  // 返回基础资料页面
  function handleBack() {
    router.back();
  }

  return (
    <GlassScreen>
      <SafeAreaView style={styles.fill}>
        <View style={styles.fill}>

          {/* 顶部导航 */}
          <View style={styles.nav}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="返回"
              onPress={handleBack}
              style={({ pressed }) => [styles.backButton, pressed && styles.backButtonPressed]}
            >
              <Ionicons name="arrow-back" size={24} color={Palette.foreground} />
            </Pressable>

            <View style={styles.navSpacer} />
          </View>

          {/* 页面内容 */}
          <ScrollView
            style={styles.fill}
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >

            {/* 标题区域 */}
            <View style={styles.header}>
              <Text dynamicTypeRamp="title1" style={styles.title}>
                挑选你感兴趣的领域
              </Text>

              <View style={styles.subtitleRow}>
                <Text dynamicTypeRamp="subheadline" style={styles.subtitle}>
                  请选择 {minSelection}-{maxSelection} 个标签，让我们更好地了解你
                </Text>

                <View style={styles.counter}>
                  <Text dynamicTypeRamp="caption1" style={styles.counterValue}>
                    {selectedCount}
                  </Text>

                  <Text dynamicTypeRamp="caption1" style={styles.counterTotal}>
                    /{maxSelection}
                  </Text>
                </View>
              </View>
            </View>

            {/* 兴趣标签区域 */}
            <View style={styles.options}>
              {loading ? (
                <View style={styles.loadingState}>
                  <ActivityIndicator size="small" color={Palette.primary} />
                  <Text dynamicTypeRamp="subheadline" style={styles.loadingLabel}>正在加载兴趣领域...</Text>
                </View>
              ) : loadError ? (
                <View style={styles.errorState}>
                  <Text dynamicTypeRamp="subheadline" style={styles.errorMessage}>{loadError}</Text>
                  <DarkButton label="重试" onPress={() => { setLoadError(null); setLoading(true); setReloadKey(key => key + 1); }} style={styles.retryButton} />
                </View>
              ) : interestOptions.length === 0 ? (
                <Text dynamicTypeRamp="subheadline" style={styles.emptyLabel}>暂无可选兴趣领域</Text>
              ) : interestOptions.map(option => {
                const selected = selectedInterestIds.includes(option.id);

                return (
                  <ContentPressable
                    key={option.id}
                    accessibilityLabel={option.name}
                    accessibilityRole="checkbox"
                    accessibilityState={{
                      checked: selected,
                    }}
                    onPress={() => toggleInterest(option.id)}
                    tone={selected ? 'dark' : 'muted'}
                    surfaceStyle={styles.chip}
                  >
                    <Text dynamicTypeRamp="subheadline"
                      style={[styles.chipMark, selected && styles.chipTextSelected]}
                    >
                      {selected ? '✓' : '+'}
                    </Text>

                    <Text dynamicTypeRamp="subheadline"
                      style={[styles.chipLabel, selected && styles.chipTextSelected]}
                    >
                      {option.name}
                    </Text>
                  </ContentPressable>
                );
              })}
            </View>

            {/* 选择状态 */}
            <View style={styles.status}>
              <Text dynamicTypeRamp="footnote" style={styles.statusLabel}>
                已选择 {selectedCount} 个标签
              </Text>

              {selectedCount < minSelection && interestOptions.length > 0 && (
                <Text dynamicTypeRamp="footnote" style={styles.statusLabel}>
                  还需选择 {minSelection - selectedCount} 个
                </Text>
              )}

              {selectedCount >= minSelection &&
                selectedCount <= maxSelection && interestOptions.length > 0 && (
                  <Text dynamicTypeRamp="footnote" style={styles.statusReady}>
                    已满足推荐要求
                  </Text>
                )}

              {selectedCount > maxSelection && (
                <Text dynamicTypeRamp="footnote" style={styles.statusError}>
                  请减少 {selectedCount - maxSelection} 个标签
                </Text>
              )}
            </View>

          </ScrollView>

          {/* 底部操作区域 */}
          <OnboardingActionBar>
            <DarkButton
              size="large"
              label={submitting ? '保存中...' : '开启'}
              trailingIcon={submitting ? undefined : 'arrow-forward'}
              onPress={handleComplete}
              disabled={!canContinue}
            />
          </OnboardingActionBar>

        </View>
      </SafeAreaView>
    </GlassScreen>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  nav: { minHeight: 56, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20 },
  backButton: { marginLeft: -8, height: 44, width: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 9999 },
  backButtonPressed: { opacity: DIMMED_OPACITY },
  navSpacer: { height: 44, width: 44 },
  scrollContent: { flexGrow: 1, paddingHorizontal: 24, paddingTop: 12, paddingBottom: 32 },
  header: { marginBottom: 32, gap: 8 },
  title: { ...Typography.title1, color: Palette.foreground },
  subtitleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  subtitle: { ...Typography.subhead, flex: 1, color: Palette.mutedForeground },
  counter: { flexDirection: 'row', alignItems: 'center', borderRadius: 9999, borderWidth: 1, borderColor: Palette.border, backgroundColor: Palette.muted, paddingHorizontal: 12, paddingVertical: 6 },
  counterValue: { ...Typography.caption1Emphasized, color: Palette.foreground },
  counterTotal: { ...Typography.caption1, color: Palette.mutedForeground },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  loadingState: { width: '100%', alignItems: 'center', paddingVertical: 40 },
  loadingLabel: { ...Typography.subhead, marginTop: 12, color: Palette.mutedForeground },
  errorState: { width: '100%', alignItems: 'center', paddingVertical: 32 },
  errorMessage: { ...Typography.subhead, color: Palette.destructive },
  retryButton: { marginTop: 12 },
  emptyLabel: { ...Typography.subhead, width: '100%', paddingVertical: 32, textAlign: 'center', color: Palette.mutedForeground },
  chip: { minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, borderRadius: 999, borderWidth: 1, borderColor: Palette.border, paddingHorizontal: 16, paddingVertical: 10 },
  chipMark: { ...Typography.subheadEmphasized, color: Palette.mutedForeground },
  chipLabel: { ...Typography.subheadEmphasized, color: Palette.foreground },
  chipTextSelected: { color: Palette.primaryForeground },
  status: { marginTop: 28, alignItems: 'center', gap: 8 },
  statusLabel: { ...Typography.footnote, color: Palette.mutedForeground },
  statusReady: { ...Typography.footnoteEmphasized, color: Palette.foreground },
  statusError: { ...Typography.footnote, color: Palette.destructive },
});
