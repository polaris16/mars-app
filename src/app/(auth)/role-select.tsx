import { createStyles } from '@/hooks/use-theme';
import { Typography } from '@/constants/typography';
import { GlassBackToolbar } from '@/components/ui/common/glass-back-toolbar';
import { GlassScreen } from '@/components/ui/common/glass-surface';
import { ContentSurface } from '@/components/ui/common/content-surface';
import { DarkButton } from '@/components/ui/common/dark-button';
import { Radio, RadioGroup, RadioIcon, RadioIndicator } from '@/components/ui/gluestack/radio';
import { OnboardingActionBar } from '@/components/onboarding/onboarding-action-bar';
import { useState } from 'react';
import {
  ScrollView,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ArrowRight } from 'lucide-react-native';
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
            <RadioGroup
              value={selectedRoleId ?? ''}
              onChange={handleSelectRole}
              isDisabled={submitting}
              accessibilityLabel="选择角色"
              style={styles.roles}
            >
              {roles.map((role) => {
                const isSelected = selectedRoleId === role.id;

                return (
                  <Radio
                    key={role.id}
                    value={role.id}
                    accessibilityLabel={role.name}
                    style={styles.roleOption}
                  >
                    <ContentSurface style={[styles.roleCard, isSelected && styles.roleCardSelected]}>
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
                        <RadioIndicator>
                          <RadioIcon />
                        </RadioIndicator>
                      </View>
                    </ContentSurface>
                  </Radio>
                );
              })}

              {roles.length === 0 && (
                <View style={styles.emptyState}>
                  <Text dynamicTypeRamp="subheadline" style={styles.description}>
                    暂无可选角色，请稍后重试
                  </Text>
                </View>
              )}
            </RadioGroup>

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
              trailingIcon={submitting ? undefined : ArrowRight}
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
  roleOption: { width: '100%' },
  roleCard: { width: '100%', padding: 20, borderWidth: 2, borderColor: 'transparent', borderRadius: 24 },
  roleCardSelected: { borderColor: palette.primary },
  roleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  roleText: { marginRight: 16, flex: 1 },
  roleName: { ...Typography.headline, marginBottom: 8, color: palette.foreground },
  emptyState: { alignItems: 'center', borderRadius: 16, borderWidth: 1, borderColor: palette.border, paddingHorizontal: 20, paddingVertical: 40 },
  selection: { marginTop: 24 },
  selectionName: { ...Typography.subheadEmphasized, color: palette.foreground },
}));
