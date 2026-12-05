import { Palette } from '@/constants/colors';
import { DIMMED_OPACITY } from '@/constants/interaction';
import { Typography } from '@/constants/typography';
import { GlassScreen } from '@/components/glass-surface';
import { ContentPressable } from '@/components/content-surface';
import { DarkButton } from '@/components/dark-button';
import { OnboardingActionBar } from '@/components/onboarding-action-bar';
import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';

import { useAuth } from '@/store/AuthContext';

export default function RoleSelectScreen() {
  const {
    roles,
    currentRole,
    selectRole,
  } = useAuth();

  const [pickedRoleId, setPickedRoleId] = useState<string>();

  const [submitting, setSubmitting] = useState(false);

  // 用户未手动选择时，默认选中当前角色，其次是第一个角色
  const selectedRole =
    roles.find((role) => role.id === pickedRoleId) ??
    roles.find((role) => role.id === currentRole?.id) ??
    roles[0];
  const selectedRoleId = selectedRole?.id;

  const canContinue = Boolean(selectedRole) && !submitting;

  const handleSelectRole = (roleId: string) => {
    if (submitting) return;
    setPickedRoleId(roleId);
  };

  const handleBack = () => {
    router.back();
  };

  const handleConfirm = () => {
    if (!selectedRole || submitting) return;

    setSubmitting(true);

    selectRole(selectedRole);

    router.replace('/(tabs)');
  };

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
                选择你的角色
              </Text>

              <Text dynamicTypeRamp="subheadline" style={styles.description}>
                根据你的使用需求，选择一个适合自己的角色，
                为你提供更精准的内容和服务。
              </Text>
            </View>

            {/* 角色列表 */}
            <View style={styles.roles}>
              {roles.map((role) => {
                const isSelected = selectedRoleId === role.id;

                return (
                  <ContentPressable
                    key={role.id}
                    accessibilityRole="radio"
                    accessibilityState={{
                      checked: isSelected,
                    }}
                    onPress={() => handleSelectRole(role.id)}
                    surfaceStyle={[styles.roleCard, isSelected && styles.roleCardSelected]}
                  >
                    <View style={styles.roleRow}>
                      <View style={styles.roleText}>
                        <Text dynamicTypeRamp="headline" style={styles.roleName}>
                          {role.name}
                        </Text>

                        <Text dynamicTypeRamp="subheadline" style={styles.description}>
                          {role.description || '根据该角色提供个性化服务'}
                        </Text>
                      </View>

                      {/* 选择状态 */}
                      <View
                        style={[styles.radio, isSelected && styles.radioSelected]}
                      >
                        {isSelected && (
                          <View style={styles.radioDot} />
                        )}
                      </View>
                    </View>
                  </ContentPressable>
                );
              })}

              {roles.length === 0 && (
                <View style={styles.emptyState}>
                  <Text dynamicTypeRamp="subheadline" style={styles.description}>
                    暂无可选角色，请稍后重试
                  </Text>
                </View>
              )}
            </View>

            {/* 选择提示 */}
            {selectedRole && (
              <View style={styles.selection}>
                <Text dynamicTypeRamp="subheadline" style={styles.description}>
                  当前选择：
                  <Text style={styles.selectionName}>
                    {selectedRole.name}
                  </Text>
                </Text>
              </View>
            )}
          </ScrollView>

          {/* 底部固定按钮 */}
          <OnboardingActionBar>
            <DarkButton
              size="large"
              label={submitting ? '正在进入...' : '确认并进入'}
              trailingIcon={submitting ? undefined : 'arrow-forward'}
              onPress={handleConfirm}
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
  scrollContent: { flexGrow: 1, paddingHorizontal: 24, paddingTop: 20, paddingBottom: 32 },
  header: { marginBottom: 32 },
  title: { ...Typography.title1, marginBottom: 12, color: Palette.foreground },
  description: { ...Typography.subhead, color: Palette.mutedForeground },
  roles: { gap: 12 },
  roleCard: { padding: 20, borderWidth: 2, borderColor: 'transparent', borderRadius: 24 },
  roleCardSelected: { borderColor: Palette.primary },
  roleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  roleText: { marginRight: 16, flex: 1 },
  roleName: { ...Typography.headline, marginBottom: 8, color: Palette.foreground },
  radio: { height: 20, width: 20, alignItems: 'center', justifyContent: 'center', borderRadius: 9999, borderWidth: 1, borderColor: Palette.controlBorder, backgroundColor: Palette.surface },
  radioSelected: { borderColor: Palette.primary, backgroundColor: Palette.primary },
  radioDot: { height: 8, width: 8, borderRadius: 9999, backgroundColor: Palette.surface },
  emptyState: { alignItems: 'center', borderRadius: 16, borderWidth: 1, borderColor: Palette.border, paddingHorizontal: 20, paddingVertical: 40 },
  selection: { marginTop: 24 },
  selectionName: { ...Typography.subheadEmphasized, color: Palette.foreground },
});
