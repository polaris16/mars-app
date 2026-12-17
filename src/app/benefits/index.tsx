import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Keyboard, Pressable, ScrollView, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { BenefitItemCard } from '@/components/benefit-item-card';
import { BottomSheet, BottomSheetForm } from '@/components/bottom-sheet';
import { GlassBackToolbar } from '@/components/glass-back-toolbar';
import { GlassPressable, GlassScreen } from '@/components/glass-surface';
import { DIMMED_OPACITY } from '@/constants/interaction';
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
  const insets = useSafeAreaInsets();
  const contentWidth = Math.min(maxWidth, width - insets.left - insets.right) - gutter * 2;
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
      <SafeAreaView edges={['top', 'bottom', 'left', 'right']} style={styles.fill}>
        <View style={styles.container}>
          <View style={styles.header}>
            <GlassBackToolbar title="权益" onBack={() => router.canGoBack() ? router.back() : router.replace('/(tabs)/profile')} />
            <GlassPressable disabled={!bindingLoaded} accessibilityLabel="添加" onPress={() => setShowBinding(true)} surfaceStyle={styles.addButton}>
              <Ionicons name="add" size={24} color={bindingLoaded ? palette.foreground : palette.disabledForeground} accessible={false} />
            </GlassPressable>
          </View>

          {loading ? (
            <View style={styles.loading}><ActivityIndicator size="large" color={palette.mutedForeground} accessible={false} /></View>
          ) : (
            <FlatList
              data={groups}
              keyExtractor={group => group.enterprise.code}
              contentContainerStyle={styles.content}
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
      </SafeAreaView>

      <BottomSheet
        visible={showBinding}
        title="添加"
        closeVariant="glass-icon"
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
        <Ionicons name="chevron-forward" size={16} color={palette.mutedForeground} accessible={false} />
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
    if (!code.trim()) return;
    try {
      setError(onBind(code));
    } catch {
      redirectToError();
    }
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
  container: { flex: 1, alignSelf: 'center', width: '100%', maxWidth },
  header: { minHeight: 64, paddingHorizontal: gutter, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  addButton: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  content: { paddingTop: 8, paddingBottom: 32, gap: 20 },
  section: { gap: 8 },
  enterprise: { minHeight: 44, paddingHorizontal: gutter, flexDirection: 'row', alignItems: 'center', gap: 6 },
  name: { ...Typography.title2, color: palette.foreground, flexShrink: 1 },
  pressed: { opacity: DIMMED_OPACITY },
  cards: { paddingHorizontal: gutter, gap: cardGap },
  single: { paddingHorizontal: gutter },
  empty: { ...Typography.footnote, paddingHorizontal: gutter, color: palette.mutedForeground },
  notice: { ...Typography.subhead, paddingHorizontal: gutter, color: palette.subtleForeground },
  input: { ...Typography.body, minHeight: 48, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 16, backgroundColor: palette.screen, color: palette.foreground },
  error: { ...Typography.subhead, color: palette.destructive },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center' },
}));
