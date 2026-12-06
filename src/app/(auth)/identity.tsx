import { ContentPressable } from '@/components/content-surface';
import { DarkButton } from '@/components/dark-button';
import { GlassScreen } from '@/components/glass-surface';
import { OnboardingActionBar } from '@/components/onboarding-action-bar';
import { Palette } from '@/constants/colors';
import { Typography } from '@/constants/typography';
import { MaterialIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState, type ComponentProps } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAuth } from '@/store/AuthContext';
import type { RegistrationIdentity } from '@/types/user';

const IDENTITY_OPTIONS: {
  value: RegistrationIdentity;
  label: string;
  description: string;
  icon: ComponentProps<typeof MaterialIcons>['name'];
}[] = [
  { value: 'senior', label: '银发族', description: '解锁退休后的精彩生活', icon: 'directions-walk' },
  { value: 'junior', label: '晚辈', description: '替忙碌的你，多照顾一点', icon: 'directions-run' },
  { value: 'enterprise', label: '企业用户', description: '传递品牌温度，提升品牌美誉', icon: 'apartment' },
];

export default function IdentityScreen() {
  const { user, updateUser } = useAuth();
  const [identity, setIdentity] = useState(user?.identity);

  function handleNextStep() {
    if (!identity) return;
    updateUser({ identity });
    router.navigate('/(auth)/basic-info');
  }

  return (
    <GlassScreen>
      <SafeAreaView style={styles.fill}>
        <View style={styles.fill}>
          <ScrollView
            style={styles.fill}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.topSpacer} />

            {/* 页面标题 */}
            <View style={styles.header}>
              <Text dynamicTypeRamp="title1" style={styles.title}>
                选择你的注册身份
              </Text>

              <Text dynamicTypeRamp="subheadline" style={styles.subtitle}>
                我们会根据你的身份，提供专属的界面与服务
              </Text>
            </View>

            {/* 身份选项 */}
            <View accessibilityRole="radiogroup" accessibilityLabel="注册身份" style={styles.options}>
              {IDENTITY_OPTIONS.map(item => {
                const selected = identity === item.value;

                return (
                  <ContentPressable
                    key={item.value}
                    accessibilityRole="radio"
                    accessibilityLabel={`${item.label}，${item.description}`}
                    accessibilityState={{ checked: selected }}
                    tone={selected ? 'dark' : 'light'}
                    onPress={() => setIdentity(item.value)}
                    surfaceStyle={styles.option}
                  >
                    <View style={[styles.optionIcon, selected && styles.optionIconSelected]}>
                      <MaterialIcons
                        name={item.icon}
                        size={26}
                        color={selected ? Palette.primaryForeground : Palette.foreground}
                      />
                    </View>

                    <View style={styles.optionText}>
                      <Text dynamicTypeRamp="headline" style={[styles.optionLabel, selected && styles.optionTextSelected]}>
                        {item.label}
                      </Text>

                      <Text dynamicTypeRamp="subheadline" style={[styles.optionDescription, selected && styles.optionTextSelected]}>
                        {item.description}
                      </Text>
                    </View>

                    <MaterialIcons
                      name={selected ? 'check-circle' : 'radio-button-unchecked'}
                      size={22}
                      color={selected ? Palette.primaryForeground : Palette.controlBorder}
                    />
                  </ContentPressable>
                );
              })}
            </View>
          </ScrollView>

          {/* 底部按钮 */}
          <OnboardingActionBar>
            <DarkButton
              size="large"
              label="下一步"
              onPress={handleNextStep}
              disabled={!identity}
            />
          </OnboardingActionBar>
        </View>
      </SafeAreaView>
    </GlassScreen>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  scrollContent: { flexGrow: 1, paddingHorizontal: 20, paddingBottom: 24 },
  topSpacer: { height: 44 },
  header: { marginBottom: 28, gap: 6 },
  title: { ...Typography.title1, color: Palette.foreground },
  subtitle: { ...Typography.subhead, color: Palette.mutedForeground },
  options: { gap: 12 },
  option: { flexDirection: 'row', alignItems: 'center', gap: 16, padding: 20 },
  optionIcon: { height: 48, width: 48, alignItems: 'center', justifyContent: 'center', borderRadius: 16, backgroundColor: Palette.fill },
  optionIconSelected: { backgroundColor: `${Palette.primaryForeground}26` },
  optionText: { flex: 1, gap: 4 },
  optionLabel: { ...Typography.headline, color: Palette.foreground },
  optionDescription: { ...Typography.subhead, color: Palette.mutedForeground },
  optionTextSelected: { color: Palette.primaryForeground },
});
