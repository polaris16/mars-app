import { ChevronRight, Plus } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { FlatList, Keyboard, Pressable, ScrollView, Text, View, useWindowDimensions } from 'react-native';

import { BenefitItemCard } from '@/components/benefits/benefit-item-card';
import { BottomSheet, BottomSheetForm } from '@/components/ui/common/bottom-sheet';
import { FloatingHeader, useFloatingListLayout } from '@/components/ui/common/floating-layout';
import { GlassPressable, GlassScreen } from '@/components/ui/common/glass-surface';
import { ScreenLoading } from '@/components/ui/common/screen-loading';
import { Input, InputField } from '@/components/ui/gluestack/input';
import { DIMMED_OPACITY, DISABLED_OPACITY } from '@/constants/interaction';
import { Typography } from '@/constants/typography';
import { createStyles, usePalette } from '@/hooks/use-theme';
import type { enterpriseBenefits } from '@/services/benefits';
import { useBenefits } from '@/store/benefits';
import { redirectToError } from '@/utils/redirect-to-error';

const maxWidth = 680;
const gutter = 16;
const cardGap = 12;

export default function BenefitsScreen() {
  const styles = useStyles();
  const palette = usePalette();
  const router = useRouter();
  const { groups, loading, authenticated, bindingLoaded, bindServiceCode } = useBenefits();
  const [showBinding, setShowBinding] = useState(false);
  const [bindingDirty, setBindingDirty] = useState(false);
  const [notice, setNotice] = useState('');
  const { width } = useWindowDimensions();
  // 横滑卡片和企业标题各自留边，列表只需避开左右安全区。
  const { setHeaderHeight, contentPadding } = useFloatingListLayout({ contentGutter: 0, hasDock: false });
  const sideInsets = contentPadding.paddingLeft + contentPadding.paddingRight;
  const contentWidth = Math.min(maxWidth, width - sideInsets) - gutter * 2;
  // 留出下一张卡片的一角，提示可以横滑。
  const previewWidth = Math.min(360, contentWidth - 36);

  const closeBinding = () => {
    Keyboard.dismiss();
    setShowBinding(false);
  };

  const onBind = (code: string) => {
    const message = bindServiceCode(code);
    if (message) return message;
    setNotice('已绑定美刻体验计划。');
    closeBinding();
    return '';
  };

  return (
    <GlassScreen>
      <View style={[styles.container, { maxWidth: maxWidth + sideInsets }]}>
        <FloatingHeader
          onBack={() => router.canGoBack() ? router.back() : router.replace('/(tabs)/profile')}
          onHeightChange={setHeaderHeight}
          right={
            <GlassPressable
              disabled={!bindingLoaded}
              accessibilityLabel="添加"
              onPress={() => setShowBinding(true)}
              style={!bindingLoaded && styles.disabled}
              surfaceStyle={styles.addButton}
            >
              <Plus size={20} color={palette.foreground} aria-hidden />
              <Text dynamicTypeRamp="headline" style={styles.addLabel}>添加</Text>
            </GlassPressable>
          }
        />

        {loading ? (
          <ScreenLoading label="正在加载权益" />
        ) : (
          <FlatList
            style={styles.fill}
            data={groups}
            keyExtractor={group => group.enterprise.code}
            automaticallyAdjustContentInsets={false}
            contentInsetAdjustmentBehavior="never"
            contentContainerStyle={[styles.content, contentPadding]}
            showsVerticalScrollIndicator={false}
            ListHeaderComponent={notice ? (
              <Text accessibilityLiveRegion="polite" dynamicTypeRamp="subheadline" style={styles.notice}>{notice}</Text>
            ) : undefined}
            ListEmptyComponent={(
              <Text dynamicTypeRamp="footnote" style={styles.empty}>{authenticated ? '暂无会员权益' : '登录后查看您的会员权益'}</Text>
            )}
            renderItem={({ item }) => <EnterpriseRow group={item} previewWidth={previewWidth} />}
          />
        )}
      </View>

      <BottomSheet
        visible={showBinding}
        title="添加"
        onClose={closeBinding}
        dismissOnBackdropPress
        hasUnsavedChanges={bindingDirty}
        avoidKeyboard
      >
        <BindingForm onBind={onBind} onDirtyChange={setBindingDirty} />
      </BottomSheet>
    </GlassScreen>
  );
}

function EnterpriseRow({ group, previewWidth }: { group: ReturnType<typeof enterpriseBenefits>; previewWidth: number }) {
  const { enterprise, items } = group;
  const styles = useStyles();
  const palette = usePalette();
  const router = useRouter();

  return (
    <View style={styles.section}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${enterprise.display_name}，查看全部权益`}
        onPress={() => router.push({ pathname: '/benefits/[code]', params: { code: enterprise.code } })}
        style={({ pressed }) => [styles.enterprise, pressed && styles.pressed]}
      >
        <Text dynamicTypeRamp="title2" style={styles.name}>{enterprise.display_name}</Text>
        <ChevronRight size={16} color={palette.mutedForeground} strokeWidth={2} accessible={false} />
      </Pressable>

      {items.length > 1 ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.cards}
          snapToInterval={previewWidth + cardGap}
          decelerationRate="fast"
        >
          {items.map(item => <BenefitItemCard key={item.id} {...item} width={previewWidth} />)}
        </ScrollView>
      ) : items.length === 1 ? (
        <View style={styles.single}><BenefitItemCard {...items[0]} /></View>
      ) : (
        <Text dynamicTypeRamp="footnote" style={styles.empty}>暂无会员权益</Text>
      )}
    </View>
  );
}

function BindingForm({ onBind, onDirtyChange }: { onBind: (code: string) => string; onDirtyChange: (dirty: boolean) => void }) {
  const styles = useStyles();
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const dirty = Boolean(code.trim());

  // The sheet asks before closing while a code is typed in.
  useEffect(() => {
    onDirtyChange(dirty);
    return () => onDirtyChange(false);
  }, [dirty, onDirtyChange]);
  const submit = () => {
    if (!code.trim()) return;
    try {
      setError(onBind(code));
    } catch {
      redirectToError();
    }
  };

  return (
    <BottomSheetForm submitLabel="绑定" submitDisabled={!code.trim()} onSubmit={submit}>
      <Input variant="screen" isInvalid={Boolean(error)} style={styles.input}>
        <InputField
          value={code}
          onChangeText={value => { setCode(value); setError(''); }}
          onSubmitEditing={submit}
          accessibilityLabel="兑换码"
          placeholder="请输入兑换码"
          autoCapitalize="characters"
          autoCorrect={false}
          maxLength={40}
          returnKeyType="done"
        />
      </Input>
      {error ? <Text accessibilityLiveRegion="polite" dynamicTypeRamp="subheadline" style={styles.error}>{error}</Text> : null}
    </BottomSheetForm>
  );
}

const useStyles = createStyles(palette => ({
  fill: { flex: 1 },
  container: { flex: 1, alignSelf: 'center', width: '100%' },
  addButton: { minHeight: 48, paddingHorizontal: 16, paddingVertical: 8, borderRadius: 9999, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4 },
  addLabel: { ...Typography.headline, color: palette.foreground, flexShrink: 1 },
  disabled: { opacity: DISABLED_OPACITY },
  content: { flexGrow: 1, gap: 20 },
  section: { gap: 8 },
  enterprise: { minHeight: 44, paddingHorizontal: gutter, flexDirection: 'row', alignItems: 'center', gap: 6 },
  name: { ...Typography.title2, color: palette.foreground, flexShrink: 1 },
  pressed: { opacity: DIMMED_OPACITY },
  cards: { paddingHorizontal: gutter, gap: cardGap },
  single: { paddingHorizontal: gutter },
  empty: { ...Typography.footnote, paddingHorizontal: gutter, color: palette.mutedForeground },
  notice: { ...Typography.subhead, paddingHorizontal: gutter, color: palette.subtleForeground },
  input: { paddingInline: 14 },
  error: { ...Typography.subhead, color: palette.destructive },
}));
