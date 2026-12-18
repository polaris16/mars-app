import { createStyles } from '@/hooks/use-theme';
import { Typography } from '@/constants/typography';
import { GlassBackToolbar } from '@/components/ui/common/glass-back-toolbar';
import { GlassScreen } from '@/components/ui/common/glass-surface';
import { ContentPressable } from '@/components/ui/common/content-surface';
import { DarkButton } from '@/components/ui/common/dark-button';
import { OnboardingActionBar } from '@/components/onboarding/onboarding-action-bar';
import { useState } from 'react';
import {
  ScrollView,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';

import { useAuth } from '@/store/AuthContext';
import { homeRouteFor } from '@/utils/home-route';

export default function RoleSelectScreen() {
  const styles = useStyles();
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
    router.dismissTo('/(auth)/interests');
  };

  const handleConfirm = () => {
    if (!selectedRole || submitting) return;

    setSubmitting(true);

    selectRole(selectedRole);

    router.replace(homeRouteFor());
  };

  return (
    <GlassScreen>
      <SafeAreaView style={styles.fill}>
        <View style={styles.fill}>

          {/* 顶部导航 */}
          <View style={styles.nav}>
            <GlassBackToolbar onBack={handleBack} />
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
              label="确认并进入"
              trailingIcon={submitting ? undefined : 'arrow-forward'}
              onPress={handleConfirm}
              loading={submitting}
              disabled={!canContinue}
            />
          </OnboardingActionBar>

        </View>
      </SafeAreaView>
    </GlassScreen>
  );
}

const useStyles = createStyles(palette => ({
  fill: { flex: 1 },
  // Same bar as the other pushed pages, so the back button sits in the same place everywhere.
  nav: { minHeight: 64, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 8 },
  scrollContent: { flexGrow: 1, paddingHorizontal: 24, paddingTop: 20, paddingBottom: 32 },
  header: { marginBottom: 32 },
  title: { ...Typography.title1, marginBottom: 12, color: palette.foreground },
  description: { ...Typography.subhead, color: palette.mutedForeground },
  roles: { gap: 12 },
  roleCard: { padding: 20, borderWidth: 2, borderColor: 'transparent', borderRadius: 24 },
  roleCardSelected: { borderColor: palette.primary },
  roleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  roleText: { marginRight: 16, flex: 1 },
  roleName: { ...Typography.headline, marginBottom: 8, color: palette.foreground },
  radio: { height: 20, width: 20, alignItems: 'center', justifyContent: 'center', borderRadius: 9999, borderWidth: 1, borderColor: palette.controlBorder, backgroundColor: palette.surface },
  radioSelected: { borderColor: palette.primary, backgroundColor: palette.primary },
  radioDot: { height: 8, width: 8, borderRadius: 9999, backgroundColor: palette.surface },
  emptyState: { alignItems: 'center', borderRadius: 16, borderWidth: 1, borderColor: palette.border, paddingHorizontal: 20, paddingVertical: 40 },
  selection: { marginTop: 24 },
  selectionName: { ...Typography.subheadEmphasized, color: palette.foreground },
}));
