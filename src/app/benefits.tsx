import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Alert, Keyboard, Linking, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type ScrollViewInstance } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BottomSheet, BottomSheetForm } from '@/components/bottom-sheet';
import { ContentSurface } from '@/components/content-surface';
import { DarkButton } from '@/components/dark-button';
import { GlassBackToolbar } from '@/components/glass-back-toolbar';
import { GlassPressable, GlassScreen } from '@/components/glass-surface';
import { createStyles, usePalette } from '@/hooks/use-theme';
import { DIMMED_OPACITY } from '@/constants/interaction';
import { Typography } from '@/constants/typography';
import { demoCodePlan, demoServiceCode, loadDemoBinding, saveDemoBinding, type BenefitPackage, type BenefitPlan, type BenefitPlansResponse } from '@/services/benefits';
import { useAuth } from '@/store/AuthContext';
import { get } from '@/utils';

export default function BenefitsScreen() {
  const { user, token } = useAuth();
  const accountId = user ? `user-${user.id}` : 'guest';
  return <BenefitsPage key={accountId} accountId={accountId} authenticated={Boolean(token)} />;
}

function BenefitsPage({ accountId, authenticated }: { accountId: string; authenticated: boolean }) {
  const styles = useStyles();
  const palette = usePalette();
  const router = useRouter();
  const [plans, setPlans] = useState<BenefitPlan[]>([]);
  const [selectedEnterpriseCode, setSelectedEnterpriseCode] = useState<string | null>(null);
  const [requestState, setRequestState] = useState<{ loading: boolean; authenticated: boolean }>({ loading: false, authenticated: false });
  const [hasBinding, setHasBinding] = useState(false);
  const [bindingLoaded, setBindingLoaded] = useState(false);
  const [showBinding, setShowBinding] = useState(false);
  const [bindingDirty, setBindingDirty] = useState(false);
  const [notice, setNotice] = useState('');
  const filterScrollRef = useRef<ScrollViewInstance>(null);

  const filterPositions = useRef<
    Record<string, { x: number; width: number }>
  >({});

  const filterContainerWidth = useRef(0);
  const filterContentWidth = useRef(0);

  useEffect(() => {
    let active = true;
    void loadDemoBinding(accountId)
      .then(bound => { if (active) setHasBinding(bound); })
      .catch(() => { if (active) setNotice('无法读取本机的服务码绑定记录。'); })
      .finally(() => { if (active) setBindingLoaded(true); });
    return () => { active = false; };
  }, [accountId]);

  useEffect(() => {
    let active = true;
    if (!authenticated) {
      return () => { active = false; };
    }
    void get<BenefitPlansResponse>('/api/users/me/benefit-plans?paginate=true&sort=default&group_by=enterprise&page=1&page_size=20')
      .then(response => {
        if (!active) return;
        setPlans(response.items);
        setSelectedEnterpriseCode(current => response.items.some(plan => plan.enterprise.code === current) ? current : response.items[0]?.enterprise.code ?? null);
      })
      .catch(error => { if (active) setNotice(error instanceof Error ? error.message : '权益加载失败，请稍后重试。'); })
      .finally(() => { if (active) setRequestState({ loading: false, authenticated }); });
    return () => { active = false; };
  }, [authenticated]);

  const loading = authenticated && (requestState.authenticated !== authenticated || requestState.loading);

  const visiblePlans = hasBinding ? [...plans, {
    enterprise: { enterprise_id: 0, code: 'meike-demo', display_name: '美刻体验', icon_url: null, status: 'active' },
    card_count: demoCodePlan.cards.length,
    packages: [demoCodePlan],
  }] : plans;
  const selected = visiblePlans.find(plan => plan.enterprise.code === selectedEnterpriseCode) ?? visiblePlans[0];

  const closeBinding = () => {
    Keyboard.dismiss();
    setShowBinding(false);
  };

  const scrollToSelectedPlan = (planId: string, index: number) => {
    requestAnimationFrame(() => {
      const position = filterPositions.current[planId];
      const containerWidth = filterContainerWidth.current;
      const contentWidth = filterContentWidth.current;

      if (!position || !containerWidth) return;

      let targetX: number;

    if (index === 0) {
        // 第一项：滚动到最左侧
        targetX = 0;
      } else if (index === visiblePlans.length - 1) {
        // 最后一项：滚动到最右侧
        targetX = contentWidth - containerWidth;
      } else {
        // 中间项：滚动到屏幕中央
        targetX =
          position.x +
          position.width / 2 -
          containerWidth / 2;
      }

      targetX = Math.max(
        0,
        Math.min(targetX, contentWidth - containerWidth),
      );

      filterScrollRef.current?.scrollTo({
        x: targetX,
        animated: true,
      });
    });
  };

  const bindServiceCode = (code: string) => {
    if (code.trim().toUpperCase() !== demoServiceCode) return '服务码无效，请检查后重试。';
    if (hasBinding) return '该服务码已绑定。';

    try {
      saveDemoBinding(accountId);
    } catch {
      return '暂时无法保存绑定记录，请重试。';
    }

    setHasBinding(true);
    setSelectedEnterpriseCode('meike-demo');
    setNotice('已绑定美刻体验计划。');
    closeBinding();
    return '';
  };

  return (
    <GlassScreen>
      <SafeAreaView edges={['top', 'bottom', 'left', 'right']} style={styles.fill}>
        <View style={styles.container}>
          <View style={styles.header}>
            <GlassBackToolbar title="权益" onBack={() => router.canGoBack() ? router.back() : router.replace('/(tabs)/profile')} />
            <GlassPressable disabled={!bindingLoaded} accessibilityLabel="添加" onPress={() => setShowBinding(true)} surfaceStyle={styles.addButton}>
              <Ionicons name="add" size={24} color={bindingLoaded ? palette.foreground : palette.disabledForeground} accessible={false} />
            </GlassPressable>
          </View>

          <ScrollView style={styles.fill} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
            <ScrollView
            ref={filterScrollRef}
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.filters}
            onLayout={event => {
              filterContainerWidth.current = event.nativeEvent.layout.width;
            }}
            onContentSizeChange={width => {
              filterContentWidth.current = width;
            }}
          >
            {visiblePlans.map((plan, index) => {
              const active = plan.enterprise.code === selected?.enterprise.code;

              return (
                <Pressable
                  key={plan.enterprise.code}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  accessibilityLabel={`${plan.enterprise.display_name}，${plan.card_count} 项权益`}
                  onLayout={event => {
                    const { x, width } = event.nativeEvent.layout;

                    filterPositions.current[plan.enterprise.code] = { x, width };
                  }}
                  onPress={() => {
                    setSelectedEnterpriseCode(plan.enterprise.code);
                    setNotice('');
                    scrollToSelectedPlan(plan.enterprise.code, index);
                  }}
                  style={({ pressed }) => [
                    styles.filter,
                    active && styles.filterActive,
                    pressed && styles.pressed,
                  ]}
                >
                  <Text
                    dynamicTypeRamp="subheadline"
                    style={[styles.actionLabel, active && styles.inverse]}
                  >
                    {plan.enterprise.display_name}
                  </Text>

                  <Text
                    dynamicTypeRamp="footnote"
                    style={[styles.secondary, active && styles.inverse]}
                  >
                    {plan.card_count} 项
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

            {notice ? <Text accessibilityLiveRegion="polite" dynamicTypeRamp="subheadline" style={styles.notice}>{notice}</Text> : null}

            {loading ? <Text dynamicTypeRamp="footnote" style={styles.secondary}>正在加载权益…</Text> : null}
            {!loading && !selected ? <Text dynamicTypeRamp="footnote" style={styles.secondary}>{notice || (authenticated ? '暂无权益计划' : '登录后查看您的权益计划')}</Text> : null}
            {selected?.packages.map(plan => <PlanCard key={plan.package_id} plan={plan} enterprise={selected.enterprise} onUseBenefit={() => router.push('/companions')} />)}
          </ScrollView>
        </View>
      </SafeAreaView>

      <BottomSheet
        visible={showBinding}
        title="添加"
        closeLabel="取消"
        closeVariant="glass-icon"
        onClose={closeBinding}
        dismissOnBackdropPress
        hasUnsavedChanges={bindingDirty}
        avoidKeyboard
      >
        <BindingForm onBind={bindServiceCode} onDirtyChange={setBindingDirty} />
      </BottomSheet>
    </GlassScreen>
  );
}

function PlanCard({ plan, enterprise, onUseBenefit }: { plan: BenefitPackage; enterprise: BenefitPlan['enterprise']; onUseBenefit: () => void }) {
  const styles = useStyles();
  const palette = usePalette();
  const usedCount = plan.cards.reduce((total, card) => total + card.used_count, 0);
  const remainingCount = plan.cards.reduce((total, card) => total + card.remaining_count, 0);

  async function handleCall(phone?: string | null) {
    const phoneNumber = phone?.trim();

    if (!phoneNumber) {
      Alert.alert('提示', '暂无联系电话');
      return;
    }

    // 仅保留电话号码中常见的拨号字符
    const normalizedPhone = phoneNumber.replace(/[^\d+*#,;]/g, '');

    if (!normalizedPhone) {
      Alert.alert('提示', '电话号码格式不正确');
      return;
    }

    const url = `tel:${normalizedPhone}`;

    try {
      const supported = await Linking.canOpenURL(url);

      if (!supported) {
        Alert.alert('提示', '当前设备不支持拨打电话');
        return;
      }

      await Linking.openURL(url);
    } catch (error) {
      console.error('拨打电话失败:', error);
      Alert.alert('提示', '无法打开电话应用，请稍后重试');
    }
  }

  return (
    <ContentSurface style={styles.plan}>
      <View style={styles.planHeading}>
        <View style={styles.icon}>
          <Ionicons name="shield-checkmark-outline" size={25} color={palette.accent} accessible={false} />
        </View>
        <View style={styles.textColumn}>
          <Text dynamicTypeRamp="footnote" style={styles.secondary}>{enterprise.display_name}</Text>
          <Text accessibilityRole="header" dynamicTypeRamp="title2" style={styles.title}>{plan.plan_name}</Text>
        </View>
      </View>

      <View style={styles.section}>
        <View style={styles.sectionHeading}>
          <Text accessibilityRole="header" dynamicTypeRamp="headline" style={styles.itemTitle}>专属权益（{plan.cards.length} 项）</Text>
          <Text dynamicTypeRamp="footnote" style={styles.secondary}>已使用 {usedCount} 次 · 剩余 {remainingCount} 次</Text>
        </View>

        {plan.cards.map(benefit => (
          <View key={`${benefit.service_version_id}-${benefit.sort_order}`} style={styles.item}>
            <View style={styles.itemHeading}>
              <View style={styles.smallIcon}><Ionicons name="mic-outline" size={20} color={palette.subtleForeground} accessible={false} /></View>
              <View style={styles.textColumn}>
                <Text dynamicTypeRamp="headline" style={styles.itemTitle}>{benefit.name}</Text>
              </View>
            </View>
            <Text dynamicTypeRamp="subheadline" style={styles.description}>{benefit.summary}</Text>
            <View style={styles.itemFooter}>
              <Text dynamicTypeRamp="footnote" style={styles.validity}>{formatValidity(benefit)}</Text>
              <DarkButton
                label={benefit.status === 'exhausted' || benefit.remaining_count <= 0 ? '已用完' : benefit.status === 'available' ? '去使用' : benefit.status}
                accessibilityLabel={`${benefit.name}，${benefit.status === 'available' && benefit.remaining_count > 0 ? '去使用' : '暂不可使用'}`}
                disabled={benefit.status !== 'available' || benefit.remaining_count <= 0}
                onPress={onUseBenefit}
              />
            </View>
          </View>
        ))}
      </View>

      <View style={styles.section}>
        <View style={styles.sectionHeading}>
          <Text accessibilityRole="header" dynamicTypeRamp="headline" style={styles.itemTitle}>客户经理{plan.contacts.length > 0 ? `（${plan.contacts.length} 人）` : ''}</Text>
          {plan.contacts.length > 0 && <Text dynamicTypeRamp="footnote" style={styles.secondary}>一对一支持</Text>}
        </View>
        {plan.contacts.length === 0 && <Text dynamicTypeRamp="footnote" style={styles.secondary}>暂未分配客户经理</Text>}
        {plan.contacts.map(manager => (
          <View key={manager.enterprise_member_id} style={[styles.item, styles.manager]}>
            <View style={[styles.smallIcon, styles.smallIconAccent]}>
              <Ionicons name="person-outline" size={18} color={palette.accent} accessible={false} />
            </View>
            <View style={styles.textColumn}>
              <Text dynamicTypeRamp="headline" style={styles.itemTitle}>{manager.work_display_name}</Text>
              <Text dynamicTypeRamp="footnote" style={styles.secondary}>{manager.work_title} · {manager.work_phone}</Text>
            </View>
            <DarkButton
            label="联系"
            accessibilityLabel={`拨打${manager.work_display_name}的电话`}
            onPress={() => handleCall(manager.work_phone)}
          />
          </View>
        ))}
      </View>
    </ContentSurface>
  );
}

function formatValidity(card: BenefitPackage['cards'][number]) {
  if (!card.valid_from && !card.valid_until) return '有效期以服务说明为准';
  const format = (value: string | null) => value ? new Intl.DateTimeFormat('zh-CN', { timeZone: card.display_timezone ?? undefined, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(value)) : '不限';
  return `有效期 ${format(card.valid_from)} 至 ${format(card.valid_until)}`;
}

function BindingForm({ onBind, onDirtyChange }: { onBind: (code: string) => string; onDirtyChange: (dirty: boolean) => void }) {
  const styles = useStyles();
  const palette = usePalette();
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const dirty = Boolean(code.trim());

  // The sheet asks before closing while a code is typed in.
  useEffect(() => {
    onDirtyChange(dirty);
    return () => onDirtyChange(false);
  }, [dirty, onDirtyChange]);
  const submit = () => {
    if (code.trim()) setError(onBind(code));
  };


  return (
    <BottomSheetForm submitLabel="绑定" submitDisabled={!code.trim()} onSubmit={submit}>
      <TextInput
        value={code}
        onChangeText={value => { setCode(value); setError(''); }}
        onSubmitEditing={submit}
        accessibilityLabel="兑换码"
        placeholder="请输入兑换码"
        placeholderTextColor={palette.placeholder}
        autoCapitalize="characters"
        autoCorrect={false}
        maxLength={40}
        returnKeyType="done"
        style={styles.input}
      />
      {error ? <Text accessibilityLiveRegion="polite" dynamicTypeRamp="subheadline" style={styles.error}>{error}</Text> : null}
    </BottomSheetForm>
  );
}

const useStyles = createStyles(palette => ({
  fill: { flex: 1 },
  container: { flex: 1, alignSelf: 'center', width: '100%', maxWidth: 680 },
  header: { minHeight: 64, paddingHorizontal: 16, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  addButton: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  content: { paddingHorizontal: 16, paddingTop: 16, paddingBottom: 32, gap: 12 },
  filters: { gap: 8, paddingVertical: 4, paddingRight: 2 },
  filter: { minHeight: 44, borderRadius: 24, paddingHorizontal: 13, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 7, backgroundColor: palette.surface, borderWidth: StyleSheet.hairlineWidth, borderColor: palette.border },
  filterActive: { backgroundColor: palette.primary, borderColor: palette.primary },
  pressed: { opacity: DIMMED_OPACITY },
  actionLabel: { ...Typography.subheadEmphasized, color: palette.foreground, textAlign: 'center' },
  inverse: { color: palette.primaryForeground },
  secondary: { ...Typography.footnote, color: palette.mutedForeground },
  notice: { ...Typography.subhead, color: palette.subtleForeground },
  plan: { padding: 16, gap: 22, borderRadius: 26 },
  planHeading: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  textColumn: { flex: 1, minWidth: 0, gap: 3 },
  title: { ...Typography.title2, color: palette.foreground, flexShrink: 1 },
  icon: { width: 46, height: 46, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: palette.accentSubtle },
  section: { gap: 10 },
  sectionHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 },
  item: { backgroundColor: palette.muted, borderRadius: 17, padding: 12, gap: 8 },
  itemHeading: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  smallIcon: { width: 38, height: 38, borderRadius: 12, backgroundColor: palette.fill, alignItems: 'center', justifyContent: 'center' },
  smallIconAccent: { backgroundColor: palette.accentSubtle },
  itemTitle: { ...Typography.headline, color: palette.foreground },
  description: { ...Typography.subhead, color: palette.subtleForeground },
  itemFooter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 },
  validity: { ...Typography.footnote, color: palette.mutedForeground, flexShrink: 1 },
  manager: { flexDirection: 'row', alignItems: 'center' },
  input: { ...Typography.body, minHeight: 48, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 16, backgroundColor: palette.screen, color: palette.foreground },
  error: { ...Typography.subhead, color: palette.destructive },
}));
