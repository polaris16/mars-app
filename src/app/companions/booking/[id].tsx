import { randomUUID } from 'expo-crypto';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Keyboard, KeyboardAvoidingView, Platform, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ContentPressable, ContentSurface } from '@/components/ui/common/content-surface';
import { DarkButton } from '@/components/ui/common/dark-button';
import { GlassBackToolbar } from '@/components/ui/common/glass-back-toolbar';
import { GlassScreen } from '@/components/ui/common/glass-surface';
import { ScreenLoading } from '@/components/ui/common/screen-loading';
import { Textarea, TextareaInput } from '@/components/ui/gluestack/textarea';
import { Typography } from '@/constants/typography';
import { createStyles } from '@/hooks/use-theme';
import { createYouthBooking, fetchYouthBookingOptions } from '@/services/benefits';
import type { YouthBookingOptions, YouthBookingOrder, YouthBookingRequest, YouthBookingSlot } from '@/types/youth-booking';

const noteLimit = 200;

export default function YouthBookingScreen() {
  const styles = useStyles();
  const router = useRouter();
  const { id, balanceId } = useLocalSearchParams<{ id: string; balanceId?: string }>();
  const goBack = () => {
    Keyboard.dismiss();
    if (router.canGoBack()) router.back();
    else if (id && balanceId) router.replace({ pathname: '/companions/[id]', params: { id, balanceId } });
    else router.replace('/benefits');
  };
  return (
    <GlassScreen>
      <SafeAreaView style={styles.page} edges={['top', 'bottom', 'left', 'right']}>
        <View style={styles.header}><GlassBackToolbar title="确认预约" onBack={goBack} /></View>
        {id && balanceId ? <BookingContent key={id + ':' + balanceId} id={id} balanceId={balanceId} onDone={goBack} /> : (
          <Text style={styles.error}>缺少伙伴或权益余额，请从权益页面进入。</Text>
        )}
      </SafeAreaView>
    </GlassScreen>
  );
}

function BookingContent({ id, balanceId, onDone }: { id: string; balanceId: string; onDone: () => void }) {
  const styles = useStyles();
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ attempt: number; options?: YouthBookingOptions; error?: string } | null>(null);
  const [locationId, setLocationId] = useState<number | null>(null);
  const [date, setDate] = useState<string | null>(null);
  const [start, setStart] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [order, setOrder] = useState<YouthBookingOrder | null>(null);
  const inFlight = useRef(false);
  const submission = useRef<{ body: string; key: string } | null>(null);

  useEffect(() => {
    let active = true;
    void fetchYouthBookingOptions(balanceId, id).then(options => {
      if (active) setResult({ attempt, options });
    }).catch(error => {
      if (active) setResult({ attempt, error: error instanceof Error ? error.message : '加载预约选项失败' });
    });
    return () => { active = false; };
  }, [balanceId, id, attempt]);

  const options = result?.attempt === attempt ? result.options : undefined;
  if (order) {
    return (
      <ScrollView contentContainerStyle={styles.content}>
        <ContentSurface style={styles.card}>
          <Text accessibilityRole="header" style={styles.heading}>预约已提交</Text>
          <Text style={styles.body}>{order.booking_status === 'pending_confirmation' ? '等待确认' : order.booking_status}</Text>
          <Text style={styles.body}>订单号 {order.order_id}</Text>
          <Text style={styles.body}>{formatDateTime(order.scheduled_start_at, options?.time_zone ?? 'Asia/Shanghai')}</Text>
          {order.location && <Text style={styles.body}>{order.location.name} · {order.location.address}</Text>}
          {order.confirm_by && <Text style={styles.body}>确认截止 {formatDateTime(order.confirm_by, options?.time_zone ?? 'Asia/Shanghai')}</Text>}
          <DarkButton label="完成" size="large" onPress={onDone} />
        </ContentSurface>
      </ScrollView>
    );
  }
  if (!result || result.attempt !== attempt) return <ScreenLoading label="正在加载预约选项" />;
  if (!options) return (
    <ContentSurface style={styles.card}>
      <Text accessibilityLiveRegion="polite" style={styles.error}>{result.error ?? '加载预约选项失败'}</Text>
      <DarkButton label="重试" onPress={() => setAttempt(value => value + 1)} />
    </ContentSurface>
  );

  const locations = [...options.locations].sort((a, b) => a.sort_order - b.sort_order);
  const location = locations.find(item => item.location_id === locationId) ?? locations[0];
  const days = options.days;
  const selectedDay = days.find(item => item.date === date) ?? days.find(item =>
    item.slots.some(slot => location && slot.available_location_ids.includes(location.location_id))
  );
  const selectedSlot = selectedDay?.slots.find(slot => slot.starts_at === start &&
    location && slot.available_location_ids.includes(location.location_id));
  const zone = options.time_zone;

  async function confirm() {
    if (!selectedSlot || !location || inFlight.current) return;
    const partnerId = Number(id);
    if (!Number.isSafeInteger(partnerId) || partnerId <= 0) return;
    const body: YouthBookingRequest = {
      partner_id: partnerId,
      location_id: location.location_id,
      starts_at: selectedSlot.starts_at,
      booking: note.trim(),
    };
    const fingerprint = JSON.stringify(body);
    inFlight.current = true;
    setSubmitting(true);
    setSubmitError('');
    Keyboard.dismiss();
    try {
      if (submission.current?.body !== fingerprint) submission.current = { body: fingerprint, key: randomUUID() };
      const created = await createYouthBooking(balanceId, body, submission.current.key);
      setOrder(created);
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : '预约提交失败，请重试');
    } finally {
      inFlight.current = false;
      setSubmitting(false);
    }
  }

  return (
    <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <ContentSurface style={styles.card}>
          <Text accessibilityRole="header" style={styles.heading}>选择服务地点</Text>
          {locations.length ? locations.map(item => (
            <ContentPressable
              key={item.location_id}
              tone={location?.location_id === item.location_id ? 'dark' : 'muted'}
              disabled={submitting}
              accessibilityState={{ selected: location?.location_id === item.location_id }}
              onPress={() => { setLocationId(item.location_id); setDate(null); setStart(null); }}
              surfaceStyle={styles.option}
            >
              <Text style={[styles.body, location?.location_id === item.location_id && styles.inverse]}>{item.name}</Text>
              <Text style={[styles.caption, location?.location_id === item.location_id && styles.inverse]}>{item.address}</Text>
              {item.arrival_notes && <Text style={[styles.caption, location?.location_id === item.location_id && styles.inverse]}>{item.arrival_notes}</Text>}
            </ContentPressable>
          )) : <Text style={styles.body}>暂无可预约地点。</Text>}
        </ContentSurface>
        <ContentSurface style={styles.card}>
          <Text accessibilityRole="header" style={styles.heading}>选择预约时段</Text>
          <Text style={styles.caption}>服务时长 {options.service_duration_minutes} 分钟 · {zone}</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
            {days.map(day => (
              <ContentPressable
                key={day.date}
                tone={selectedDay?.date === day.date ? 'dark' : 'muted'}
                disabled={submitting || !day.slots.some(slot => location && slot.available_location_ids.includes(location.location_id))}
                accessibilityState={{ selected: selectedDay?.date === day.date }}
                onPress={() => { setDate(day.date); setStart(null); }}
                surfaceStyle={styles.option}
              >
                <Text style={[styles.body, selectedDay?.date === day.date && styles.inverse]}>
                  {day.date === options.today ? '今天 · ' + day.date : day.date}
                </Text>
              </ContentPressable>
            ))}
          </ScrollView>
          {selectedDay?.slots.filter(slot => location && slot.available_location_ids.includes(location.location_id)).map(slot => (
              <ContentPressable
                key={slot.starts_at}
                tone={start === slot.starts_at ? 'dark' : 'muted'}
                disabled={submitting}
                accessibilityState={{ selected: start === slot.starts_at, disabled: submitting }}
                onPress={() => setStart(slot.starts_at)}
                surfaceStyle={styles.option}
              >
                <Text style={[styles.body, start === slot.starts_at && styles.inverse]}>{formatSlot(slot, zone)}</Text>
              </ContentPressable>
          ))}
          {!selectedDay?.slots.some(slot => location && slot.available_location_ids.includes(location.location_id)) &&
            <Text style={styles.body}>暂无可预约时段。</Text>}
        </ContentSurface>
        <ContentSurface style={styles.card}>
          <Text accessibilityRole="header" style={styles.heading}>预约留言</Text>
          <Textarea>
            <TextareaInput accessibilityLabel="预约留言，选填" editable={!submitting} maxLength={noteLimit} value={note} onChangeText={setNote} placeholder="请输入预约留言" />
          </Textarea>
          <Text style={styles.caption}>{note.length}/{noteLimit} 字</Text>
        </ContentSurface>
        {submitError ? <Text accessibilityLiveRegion="polite" style={styles.error}>{submitError}</Text> : null}
      </ScrollView>
      <View style={styles.footer}>
        <DarkButton size="large" label="提交预约" loading={submitting} disabled={!selectedSlot || !location} onPress={() => void confirm()} />
      </View>
    </KeyboardAvoidingView>
  );
}

function formatDateTime(value: string, timeZone: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '时间待确认';
  return new Intl.DateTimeFormat('zh-CN', { timeZone, month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(date);
}

function formatSlot(slot: YouthBookingSlot, timeZone: string) {
  const formatter = new Intl.DateTimeFormat('zh-CN', { timeZone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  return formatter.format(new Date(slot.starts_at)) + '–' + formatter.format(new Date(slot.ends_at));
}

const useStyles = createStyles(palette => ({
  fill: { flex: 1 },
  page: { flex: 1, width: '100%', maxWidth: 680, alignSelf: 'center' },
  header: { minHeight: 64, paddingHorizontal: 16, paddingVertical: 8, justifyContent: 'center', alignItems: 'flex-start' },
  content: { padding: 16, gap: 12 },
  card: { padding: 16, borderRadius: 22, gap: 12 },
  heading: { ...Typography.headline, color: palette.foreground },
  body: { ...Typography.subhead, color: palette.foreground },
  caption: { ...Typography.footnote, color: palette.mutedForeground },
  inverse: { color: palette.primaryForeground },
  error: { ...Typography.footnote, color: palette.destructive, paddingHorizontal: 16 },
  option: { minHeight: 44, padding: 12, gap: 4, borderRadius: 14, justifyContent: 'center' },
  row: { gap: 8 },
  footer: { paddingHorizontal: 16, paddingVertical: 8 },
}));
