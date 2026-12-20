import { Calendar, ChevronRight, CircleCheck, Lock, MapPin, MessageCircle, type LucideIcon } from 'lucide-react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Keyboard, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BottomSheet, BottomSheetForm } from '@/components/ui/common/bottom-sheet';
import { ContentPressable, ContentSurface } from '@/components/ui/common/content-surface';
import { DarkButton } from '@/components/ui/common/dark-button';
import { GlassBackToolbar } from '@/components/ui/common/glass-back-toolbar';
import { GlassScreen } from '@/components/ui/common/glass-surface';
import { Button, ButtonText } from '@/components/ui/gluestack/button';
import { Textarea, TextareaInput } from '@/components/ui/gluestack/textarea';
import { createStyles, usePalette } from '@/hooks/use-theme';
import { companions, type Companion } from '@/constants/companions';
import { Typography } from '@/constants/typography';
import { formatBookingTime, formatSlotTime, getBookingDays, serviceAddress, type BookingAddress, type BookingSlot } from '@/services/companion-booking';
import { useCompanionSession } from '@/store/companion-session';

const periods = ['上午时段', '下午时段', '晚间深度倾听'] as const;
const noteLimit = 200;

export default function ConfirmBookingScreen() {
  const styles = useStyles();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const companion = companions.find(item => item.id === id);

  const goBack = () => {
    Keyboard.dismiss();
    if (router.canGoBack()) router.back();
    else if (companion) router.replace({ pathname: '/companions/[id]', params: { id: companion.id } });
    else router.replace('/companions');
  };

  return (
    <GlassScreen>
      <SafeAreaView edges={['top', 'bottom', 'left', 'right']} style={styles.page}>
        <View style={styles.header}><GlassBackToolbar title="确认预约" onBack={goBack} /></View>
        {companion ? <BookingForm key={companion.id} companion={companion} onBack={goBack} /> : (
          <ContentSurface style={[styles.card, styles.missing]}>
            <Text dynamicTypeRamp="subheadline" style={styles.bodySecondary}>找不到这位青年伙伴。</Text>
          </ContentSurface>
        )}
      </SafeAreaView>
    </GlassScreen>
  );
}

function BookingForm({ companion, onBack }: { companion: Companion; onBack: () => void }) {
  const styles = useStyles();
  const palette = usePalette();
  const { width, fontScale } = useWindowDimensions();
  const { bookings, recordBooking } = useCompanionSession();
  const [days, setDays] = useState(() => getBookingDays(companion.availability));
  const [dateKey, setDateKey] = useState<number | null>(null);
  const [start, setStart] = useState<number | null>(null);
  const [address, setAddress] = useState(serviceAddress);
  const [note, setNote] = useState('');
  const [editingAddress, setEditingAddress] = useState(false);
  const [addressDirty, setAddressDirty] = useState(false);
  const [slotExpired, setSlotExpired] = useState(false);
  const booking = bookings[companion.id];
  const day = days.find(item => item.availableCount > 0 && item.dateKey === dateKey)
    ?? days.find(item => item.availableCount > 0);
  const selectedSlot = day?.slots.find(slot => slot.start === start && !slot.unavailableReason);
  const stackSlots = width < 360 || fontScale >= 1.4;

  const confirm = () => {
    if (!day || !selectedSlot || booking) return;
    const updatedDays = getBookingDays(companion.availability);
    const updatedDay = updatedDays.find(item => item.dateKey === day.dateKey);
    const available = updatedDay?.slots.some(slot => slot.start === selectedSlot.start && !slot.unavailableReason);
    if (!available) {
      setDays(updatedDays);
      setStart(null);
      setSlotExpired(true);
      return;
    }

    recordBooking(companion.id, { start: selectedSlot.start, end: selectedSlot.end, address, note: note.trim() });
    onBack();
  };

  if (booking) {
    return (
      <ScrollView contentContainerStyle={styles.content}>
        <ContentSurface style={styles.card}>
          <Text accessibilityRole="header" dynamicTypeRamp="headline" style={styles.heading}>已记录预约意向（演示）</Text>
          <Text dynamicTypeRamp="subheadline" style={styles.bodySecondary}>{formatBookingTime(booking)}</Text>
          <Text dynamicTypeRamp="subheadline" style={styles.bodySecondary}>{booking.address.detail}</Text>
          {booking.note ? <Text dynamicTypeRamp="subheadline" style={styles.bodySecondary}>留言 · {booking.note}</Text> : null}
        </ContentSurface>
      </ScrollView>
    );
  }

  return (
    <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        style={styles.fill}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      >
        <ContentSurface style={styles.card}>
          <View style={styles.addressHeading}>
            <SectionTitle icon={MapPin} title="预约地址" />
            <ContentPressable onPress={() => { Keyboard.dismiss(); setEditingAddress(true); }} surfaceStyle={styles.changeAddress}>
              <Text dynamicTypeRamp="footnote" style={styles.actionText}>更换地址</Text>
              <ChevronRight size={16} color={palette.mutedForeground} strokeWidth={2} accessible={false} />
            </ContentPressable>
          </View>
          <View style={styles.addressCard}>
            {address.name ? (
              <View style={styles.addressName}>
                <Text dynamicTypeRamp="subheadline" style={styles.addressTitle}>{address.name}</Text>
                <Text dynamicTypeRamp="caption1" style={styles.addressBadge}>服务网点</Text>
              </View>
            ) : null}
            <Text dynamicTypeRamp="subheadline" style={styles.bodySecondary}>{address.detail}</Text>
          </View>
        </ContentSurface>

        <ContentSurface style={styles.card}>
          <SectionTitle icon={Calendar} title="选择预约时段" subtitle={`与${companion.name}交流 · 北京时间`} />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.dates}>
            {days.map(item => {
              const active = item.dateKey === day?.dateKey;
              const disabled = item.availableCount === 0;
              const status = disabled ? '暂无时段' : `可约 ${item.availableCount} 个`;
              return (
                <ContentPressable
                  key={item.dateKey}
                  tone={active ? 'dark' : 'muted'}
                  disabled={disabled}
                  accessibilityLabel={`${item.title} ${item.dateLabel}，${status}`}
                  accessibilityState={{ selected: active, disabled }}
                  onPress={() => {
                    if (active) return;
                    setDateKey(item.dateKey);
                    setStart(null);
                    setSlotExpired(false);
                  }}
                  surfaceStyle={styles.dateButton}
                >
                  <Text dynamicTypeRamp="caption1" style={[styles.caption, active && styles.inverse]}>{item.title}</Text>
                  <Text dynamicTypeRamp="subheadline" style={[styles.addressTitle, active && styles.inverse]}>{item.dateLabel}</Text>
                  <Text dynamicTypeRamp="caption1" style={[styles.caption, active && styles.inverse]}>{status}</Text>
                </ContentPressable>
              );
            })}
          </ScrollView>

          {slotExpired && <Text accessibilityLiveRegion="polite" dynamicTypeRamp="footnote" style={styles.error}>所选时段已不可预约，请重新选择。</Text>}
          {day ? periods.map(period => (
            <View key={period} style={styles.slotSection}>
              <Text accessibilityRole="header" dynamicTypeRamp="subheadline" style={styles.addressTitle}>{period}</Text>
              <View style={[styles.slotGroup, !stackSlots && styles.slotRow]}>
                {day.slots.filter(slot => slot.period === period).map(slot => (
                  <SlotButton
                    key={slot.start}
                    slot={slot}
                    selected={start === slot.start}
                    inRow={!stackSlots}
                    onPress={() => { setStart(slot.start); setSlotExpired(false); }}
                  />
                ))}
              </View>
            </View>
          )) : <Text dynamicTypeRamp="subheadline" style={styles.bodySecondary}>暂无可预约的时段。</Text>}
        </ContentSurface>

        <ContentSurface style={styles.card}>
          <SectionTitle icon={MessageCircle} title="预约留言与心愿嘱托" subtitle="可以告诉伙伴您想聊的话题，或需要协助的生活小事。" />
          <Textarea style={styles.noteField}>
            <TextareaInput
              accessibilityLabel="预约留言，选填"
              maxLength={noteLimit}
              value={note}
              onChangeText={setNote}
              placeholder="例如，想和您一起翻翻旧相册。"
            />
            <Text dynamicTypeRamp="caption1" style={styles.counter}>{note.length}/{noteLimit} 字</Text>
          </Textarea>
        </ContentSurface>
      </ScrollView>

      <View style={styles.footer}>
        <DarkButton size="large" label="确定" disabled={!selectedSlot} onPress={confirm} />
      </View>

      <BottomSheet visible={editingAddress} title="更换地址" avoidKeyboard dismissOnBackdropPress hasUnsavedChanges={addressDirty} onClose={() => { Keyboard.dismiss(); setEditingAddress(false); }}>
        {editingAddress && <AddressForm initialAddress={address} onDirtyChange={setAddressDirty} onSelect={value => {
          Keyboard.dismiss();
          setAddress(value);
          setEditingAddress(false);
        }} />}
      </BottomSheet>
    </KeyboardAvoidingView>
  );
}

function SectionTitle({ icon, title, subtitle }: { icon: LucideIcon; title: string; subtitle?: string }) {
  const styles = useStyles();
  const palette = usePalette();
  const Icon = icon;
  return (
    <View style={styles.sectionTitle}>
      <Icon size={21} color={palette.foreground} strokeWidth={2} accessible={false} />
      <View style={styles.sectionText}>
        <Text accessibilityRole="header" dynamicTypeRamp="headline" style={styles.heading}>{title}</Text>
        {subtitle ? <Text dynamicTypeRamp="footnote" style={styles.secondary}>{subtitle}</Text> : null}
      </View>
    </View>
  );
}

function SlotButton({ slot, selected, inRow, onPress }: { slot: BookingSlot; selected: boolean; inRow: boolean; onPress: () => void }) {
  const styles = useStyles();
  const palette = usePalette();
  const time = formatSlotTime(slot.start, slot.end);
  const disabled = Boolean(slot.unavailableReason);
  const status = slot.unavailableReason ?? (selected ? '已选择' : '可预约');

  return (
    <ContentPressable
      tone={selected ? 'dark' : 'muted'}
      disabled={disabled}
      accessibilityLabel={`${time}，${status}`}
      accessibilityState={{ selected, disabled }}
      onPress={onPress}
      style={inRow && styles.slotTarget}
      surfaceStyle={styles.slotButton}
    >
      <View style={styles.slotHeading}>
        <Text dynamicTypeRamp="subheadline" style={[styles.addressTitle, selected && styles.inverse, disabled && styles.captionColor]}>{time}</Text>
        {selected && <CircleCheck size={18} color={palette.primaryForeground} strokeWidth={2.2} accessible={false} />}
        {disabled && <Lock size={15} color={palette.mutedForeground} strokeWidth={2} accessible={false} />}
      </View>
      <Text dynamicTypeRamp="caption1" style={[styles.caption, selected && styles.inverse]}>{status}</Text>
    </ContentPressable>
  );
}

function AddressForm({ initialAddress, onDirtyChange, onSelect }: { initialAddress: BookingAddress; onDirtyChange: (dirty: boolean) => void; onSelect: (address: BookingAddress) => void }) {
  const styles = useStyles();
  const initialDraft = initialAddress.name ? '' : initialAddress.detail;
  const [draft, setDraft] = useState(initialDraft);
  const detail = draft.trim();
  const dirty = detail !== initialDraft.trim();

  // The sheet asks before closing while the address has been edited.
  useEffect(() => {
    onDirtyChange(dirty);
    return () => onDirtyChange(false);
  }, [dirty, onDirtyChange]);

  return (
    <BottomSheetForm submitLabel="使用此地址" submitDisabled={!detail} onSubmit={() => onSelect({ detail })}>
      <Textarea>
        <TextareaInput
          accessibilityLabel="详细地址"
          maxLength={160}
          value={draft}
          onChangeText={setDraft}
          placeholder="请输入详细地址"
        />
      </Textarea>
      <Button action="muted" size="lg" onPress={() => onSelect(serviceAddress)} style={styles.confirmButton}>
        <ButtonText dynamicTypeRamp="subheadline" style={styles.confirmLabel}>使用服务网点地址</ButtonText>
      </Button>
    </BottomSheetForm>
  );
}

const useStyles = createStyles(palette => ({
  fill: { flex: 1 },
  page: { flex: 1, width: '100%', maxWidth: 680, alignSelf: 'center' },
  header: { minHeight: 64, justifyContent: 'center', alignItems: 'flex-start', paddingHorizontal: 16, paddingVertical: 8 },
  content: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 16, gap: 12 },
  card: { padding: 16, borderRadius: 22, gap: 12 },
  missing: { marginHorizontal: 16 },
  heading: { ...Typography.headline, color: palette.foreground },
  secondary: { ...Typography.footnote, color: palette.mutedForeground },
  bodySecondary: { ...Typography.subhead, color: palette.subtleForeground },
  caption: { ...Typography.caption1, color: palette.mutedForeground },
  captionColor: { color: palette.mutedForeground },
  inverse: { color: palette.primaryForeground },
  error: { ...Typography.footnote, color: palette.destructive },
  sectionTitle: { flexDirection: 'row', alignItems: 'flex-start', flexShrink: 1, gap: 8 },
  sectionText: { flexShrink: 1, gap: 3 },
  addressHeading: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 4 },
  changeAddress: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: 3, borderRadius: 9999 },
  actionText: { ...Typography.footnoteEmphasized, color: palette.subtleForeground },
  addressCard: { backgroundColor: palette.muted, padding: 12, borderRadius: 14, gap: 6 },
  addressName: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
  addressTitle: { ...Typography.subheadEmphasized, color: palette.foreground, flexShrink: 1 },
  addressBadge: { ...Typography.caption1Emphasized, color: palette.primaryForeground, backgroundColor: palette.primary, borderRadius: 14, paddingHorizontal: 8, paddingVertical: 4 },
  dates: { gap: 8, paddingVertical: 2 },
  dateButton: { minWidth: 76, paddingHorizontal: 8, paddingVertical: 9, borderRadius: 14, alignItems: 'center', gap: 3 },
  slotSection: { gap: 6 },
  slotGroup: { gap: 8 },
  slotRow: { flexDirection: 'row' },
  slotTarget: { flex: 1, minWidth: 0 },
  slotButton: { flexGrow: 1, minHeight: 66, padding: 10, borderRadius: 14, justifyContent: 'center', gap: 4 },
  slotHeading: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 4 },
  noteField: { gap: 4 },
  counter: { ...Typography.caption1, color: palette.mutedForeground, textAlign: 'right' },
  footer: { paddingHorizontal: 16, paddingVertical: 8, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: palette.border },
  confirmButton: { paddingHorizontal: 16 },
  confirmLabel: { ...Typography.subheadEmphasized, color: palette.foreground },
}));
