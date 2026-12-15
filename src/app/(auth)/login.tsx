import { ContentSurface } from '@/components/content-surface';
import { GlassScreen } from '@/components/glass-surface';
import { createStyles, usePalette } from '@/hooks/use-theme';
import { DIMMED_OPACITY } from '@/constants/interaction';
import { Typography } from '@/constants/typography';
import { useInputHeight } from '@/hooks/use-input-height';
import { loginWithPhoneCode, sendPhoneCode } from '@/services/authService';
import { ApiError } from '@/utils';
import { useAuth } from '@/store/AuthContext';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { openBrowserAsync } from 'expo-web-browser';

import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Keyboard, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View, useWindowDimensions, type TextInputInstance } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Path, Rect } from 'react-native-svg';

import { Ionicons } from '@expo/vector-icons';

import { DarkButton } from '@/components/dark-button';
import { Input, InputField } from '@/components/ui/input';
import { useGlassAccessibility } from '@/components/ui/liquid-glass';

const PHONE_LENGTH = 11;
const CODE_LENGTH = 6;
const MIN_TARGET = 44;
const CHECK_SIZE = 22;
const POLICIES = [
  { title: '用户协议', url: process.env.EXPO_PUBLIC_USER_AGREEMENT_URL?.trim() },
  { title: '隐私政策', url: process.env.EXPO_PUBLIC_PRIVACY_POLICY_URL?.trim() },
];
type Feedback = { message: string; field?: 'phone' | 'code' | 'agreement' | 'policy'; error?: boolean };

/** Autofill and paste can add the country code and separators, e.g. "+86 138 0013 8000". */
function nationalNumber(value: string) {
  const digits = value.replace(/\D/g, '');
  const national = digits.length > PHONE_LENGTH ? digits.replace(/^(?:00)?86/, '') : digits;
  return national.slice(0, PHONE_LENGTH);
}

export default function LoginScreen() {
  const styles = useStyles();
  const palette = usePalette();
  const inputHeight = useInputHeight();
  const { fontScale, width } = useWindowDimensions();
  const { highContrast } = useGlassAccessibility();
  // Reserve the full row for digits on narrow screens and at larger text sizes.
  const stackedFields = width < 360 || fontScale >= 1.2;
  const checkSize = Math.round(CHECK_SIZE * Math.min(fontScale, 2));
  const phoneInput = useRef<TextInputInstance>(null);
  const codeInput = useRef<TextInputInstance>(null);
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [agreed, setAgreed] = useState(false);
  // The number in the field now; a request that is still in flight only has the one it started with.
  const latestPhone = useRef(phone);
  // The number the last code was sent to, and when another can be sent to it.
  const [requestedPhone, setRequestedPhone] = useState('');
  const [resendAt, setResendAt] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [sendingCode, setSendingCode] = useState(false);
  // A non-editable field can't take focus, so focus is requested here and applied after the render that makes it editable.
  const [codeFocusRequests, setCodeFocusRequests] = useState(0);
  const [feedback, setFeedback] = useState<Feedback>();
  const { login } = useAuth();
  const [submitting, setSubmitting] = useState(false);

  const phoneValid = /^1[3-9]\d{9}$/.test(phone);
  // The code that was sent stays usable while the number is being edited; only another complete
  // number needs a code of its own, and it can ask for one right away.
  const codeAvailable = requestedPhone !== '' && !(phoneValid && phone !== requestedPhone);
  const resendWait = codeAvailable ? secondsLeft : 0;
  const phoneInvalid = feedback?.field === 'phone';
  const codeInvalid = feedback?.field === 'code' && !!feedback.error;
  const agreementInvalid = feedback?.field === 'agreement';

  // Counted from the clock, because timers stop while the app is in the background.
  useEffect(() => {
    if (!resendAt) return;
    const timer = setInterval(() => {
      const left = Math.max(0, Math.ceil((resendAt - Date.now()) / 1000));
      setSecondsLeft(left);
      if (left === 0) clearInterval(timer);
    }, 1000);
    return () => clearInterval(timer);
  }, [resendAt]);

  useEffect(() => {
    if (codeFocusRequests > 0) codeInput.current?.focus();
  }, [codeFocusRequests]);

  function showFeedback(next: Feedback) {
    setFeedback(next);
    // accessibilityLiveRegion only works on Android; VoiceOver needs an explicit announcement.
    if (Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(next.message);
  }

  function validatePhone() {
    if (phoneValid) return true;
    showFeedback({ message: '请输入有效的中国大陆手机号码', field: 'phone', error: true });
    phoneInput.current?.focus();
    return false;
  }

  async function requestCode() {
    if (!validatePhone() || sendingCode || submitting || resendWait > 0) return;
    // The number can be edited while the request is in flight; the result is then about another number.
    const stillCurrent = () => latestPhone.current === phone;
    try {
      setSendingCode(true);
      setFeedback(undefined);
      const response = await sendPhoneCode({ phone });
      setRequestedPhone(phone);
      setResendAt(Date.now() + response.expires_in * 1000);
      setSecondsLeft(response.expires_in);
      if (!stillCurrent()) return;
      setCode('');
      showFeedback({ message: response.message, field: 'code' });
      setCodeFocusRequests(count => count + 1);
    } catch (error) {
      if (!stillCurrent()) return;
      showFeedback({
        message: error instanceof ApiError ? error.message : '验证码发送失败，请稍后重试',
        field: 'code',
        error: true,
      });
    } finally {
      setSendingCode(false);
    }
  }

  async function submit() {
    if (submitting) return;

    // 1. 检查协议
    if (!agreed) {
      Keyboard.dismiss();
      showFeedback({
        message: '请先阅读并同意用户协议和隐私政策',
        field: 'agreement',
        error: true,
      });
      return;
    }

    // 2. 检查手机号
    if (!validatePhone()) return;

    // 3. 检查验证码请求状态：验证码只对获取它的号码有效
    const codeRequested = phone === requestedPhone;
    if (!codeRequested || code.length !== CODE_LENGTH) {
      showFeedback({
        message: codeRequested
          ? '请输入6位短信验证码'
          : requestedPhone
            ? '手机号码已更改，请重新获取验证码'
            : '请先获取验证码',
        field: 'code',
        error: true,
      });

      codeInput.current?.focus();
      return;
    }

    try {
      Keyboard.dismiss();
      setSubmitting(true);
      setFeedback(undefined);

      const response = await loginWithPhoneCode({ phone, code });
      await login({
        token: response.access_token,
        user: {
          id: String(response.user.user_id),
          nickname: response.user.display_name ?? `用户${phone.slice(-4)}`,
          avatar: response.user.avatar_url ?? '',
          profileCompleted: response.onboarding_completed,
          interestsCompleted: response.onboarding_completed,
          interests: [],
        },
        roles: [],
      });

      if (response.onboarding_completed) {
        router.replace('/(tabs)');
      } else {
        // Keep login in the onboarding stack without retaining the used code.
        setCode('');
        router.push('/(auth)/basic-info');
      }
    } catch (error) {
      console.error('登录失败:', error);

      // 400 and 401 mean the server refused the code, so the error goes to that field and focus returns to it.
      const codeRefused = error instanceof ApiError && (error.status === 400 || error.status === 401);
      showFeedback({
        message: error instanceof ApiError ? error.message : '登录失败，请稍后重试',
        field: codeRefused ? 'code' : undefined,
        error: true,
      });
      if (codeRefused) setCodeFocusRequests(count => count + 1);
    } finally {
      setSubmitting(false);
    }
  }

  function changeAgreement(checked: boolean) {
    setAgreed(checked);
    if (agreementInvalid) setFeedback(undefined);
  }

  async function openPolicy({ title, url }: (typeof POLICIES)[number]) {
    Keyboard.dismiss();
    if (!url?.startsWith('https://')) {
      showFeedback({ field: 'policy', error: true, message: `《${title}》暂不可用` });
      return;
    }
    if (feedback?.field === 'policy') setFeedback(undefined);
    try {
      await openBrowserAsync(url);
    } catch {
      showFeedback({ field: 'policy', error: true, message: `无法打开《${title}》，请稍后重试` });
    }
  }

  function changePhone(value: string) {
    const next = nationalNumber(value);
    // Digits typed past the limit leave the number, and any message about it, as they were.
    if (next === phone) return;
    latestPhone.current = next;
    setPhone(next);
    // The typed code, the requested number and its wait are kept: a slip while editing costs nothing.
    setFeedback(undefined);
  }

  function feedbackFor(field: Feedback['field']) {
    if (!feedback || feedback.field !== field) return null;
    return <Text dynamicTypeRamp="footnote" style={[styles.feedback, feedback.error && styles.feedbackError]} accessibilityLiveRegion="polite">{feedback.message}</Text>;
  }

  // The filled fields have no outline at rest; an error or Increase Contrast shows the 1pt border.
  // Inline, because on web the Input's own border class overrides a StyleSheet color.
  const fieldFrame = (invalid: boolean) => ({
    height: inputHeight,
    borderColor: invalid ? palette.destructive : highContrast ? palette.primary : 'transparent',
  });

  const clearPhoneButton = phone.length > 0 && (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="清除手机号码"
      disabled={submitting}
      style={({ pressed }) => [styles.clearButton, pressed && styles.dimmed]}
      onPress={() => { changePhone(''); phoneInput.current?.focus(); }}
    >
      <Ionicons name="close-circle" size={20} color={palette.mutedForeground} />
    </Pressable>
  );

  const codeRequestDisabled = sendingCode || submitting || resendWait > 0;
  const codeRequestButton = (
    <Pressable accessibilityRole="button" disabled={codeRequestDisabled} onPress={requestCode} style={({ pressed }) => [styles.codeRequestButton, (pressed || codeRequestDisabled) && styles.dimmed]}>
      <View style={[styles.codeRequestBezel, stackedFields && styles.codeRequestBezelStacked]}>
        <Text dynamicTypeRamp="footnote" style={styles.codeRequestLabel}>{sendingCode ? '发送中...' : resendWait > 0 ? `${resendWait}s 后重试` : '获取验证码'}</Text>
      </View>
    </Pressable>
  );

  return (
    <GlassScreen>
      <SafeAreaView style={styles.fill}>
        <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'ios' ? 'padding' : Platform.OS === 'android' ? 'height' : undefined}>
          <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" showsVerticalScrollIndicator={false}>
            <View style={styles.page}>
              <View style={styles.brand}>
                <Image source={require('@/assets/images/splash-logo.png')} style={styles.logo} contentFit="contain" accessible={false} />
                <Text dynamicTypeRamp="title1" style={styles.title} accessibilityRole="header">美刻</Text>
                <Text dynamicTypeRamp="subheadline" style={styles.mutedSubhead}>此刻，即美好</Text>
              </View>

              <ContentSurface style={styles.form}>
                <View style={styles.field}>
                  <View style={[styles.phoneHeader, stackedFields && styles.phoneHeaderStacked]}>
                    <Text dynamicTypeRamp="subheadline" style={[styles.mutedSubhead, styles.fill]}>
                      {stackedFields ? '手机号码（+86）' : '手机号码'}
                    </Text>
                    {stackedFields && clearPhoneButton}
                  </View>
                  <Input style={[styles.phoneInput, fieldFrame(phoneInvalid)]} isInvalid={phoneInvalid}>
                    {/* Only mainland numbers are supported, so the prefix is a label; the field's own label reads it out. */}
                    {!stackedFields && (
                      <>
                        <Text dynamicTypeRamp="body" style={styles.countryCode} accessibilityElementsHidden importantForAccessibility="no">+86</Text>
                        <View style={styles.inputDivider} />
                      </>
                    )}
                    <InputField style={styles.phoneField}
                      // The creator infers props as the ref type, but forwards a native TextInput.
                      ref={(input) => { phoneInput.current = input as unknown as TextInputInstance | null; }}
                      accessibilityLabel="手机号码，中国大陆 +86"
                      // `tel` is the value iOS maps to its phone number suggestions; `tel-national` is Android-only.
                      autoComplete="tel"
                      editable={!submitting}
                      placeholderTextColor={palette.mutedForeground}
                      keyboardType="phone-pad"
                      onChangeText={changePhone}
                      placeholder="请输入手机号码"
                      value={phone}
                    />
                    {!stackedFields && clearPhoneButton}
                  </Input>
                  {feedbackFor('phone')}
                </View>

                <View style={styles.field}>
                  <Text dynamicTypeRamp="subheadline" style={styles.mutedSubhead}>短信验证码</Text>
                  <Input style={[styles.codeInput, fieldFrame(codeInvalid)]} isInvalid={codeInvalid}>
                    <Svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke={palette.placeholder} strokeWidth={1.8} accessible={false} style={!codeAvailable && styles.dimmed}>
                      <Path d="M12 3 3.5 6.5V12c0 5 4.5 8 8.5 9 4-1 8.5-4 8.5-9V6.5L12 3Z" strokeLinejoin="round" />
                      <Rect x={8.5} y={10} width={7} height={6} rx={1.5} /><Path d="M10 10V8a2 2 0 0 1 4 0v2" />
                    </Svg>
                    {/* Not dimmed while unavailable: the placeholder is the instruction and has to stay readable. */}
                    <InputField style={styles.codeField}
                      ref={(input) => { codeInput.current = input as unknown as TextInputInstance | null; }}
                      accessibilityLabel="短信验证码"
                      accessibilityState={{ disabled: !codeAvailable }}
                      editable={codeAvailable && !submitting}
                      autoComplete={Platform.OS === 'android' ? 'sms-otp' : 'one-time-code'}
                      placeholderTextColor={palette.mutedForeground}
                      keyboardType="number-pad"
                      maxLength={CODE_LENGTH}
                      onChangeText={(value) => {
                        setCode(value.replace(/\D/g, '').slice(0, CODE_LENGTH));
                        setFeedback(undefined);
                      }}
                      onSubmitEditing={submit}
                      placeholder={codeAvailable ? '请输入6位验证码' : '请先获取验证码'}
                      value={code}
                    />
                    {!stackedFields && codeRequestButton}
                  </Input>
                  {stackedFields && codeRequestButton}
                  {feedbackFor('code')}
                </View>

                <DarkButton
                  size="large"
                  label="登录"
                  style={styles.submitButton}
                  onPress={submit}
                  loading={submitting}
                  disabled={code.length !== CODE_LENGTH}
                />
                {feedbackFor(undefined)}
              </ContentSurface>

              <View style={styles.agreement}>
                <View style={styles.agreementRow}>
                  <Pressable
                    accessibilityRole="checkbox"
                    accessibilityLabel="我已阅读并同意用户协议和隐私政策"
                    aria-checked={agreed}
                    onPress={() => changeAgreement(!agreed)}
                    style={({ pressed }) => [styles.agreementToggle, pressed && styles.dimmed]}
                  >
                    <Ionicons name={agreed ? 'checkmark-circle' : 'ellipse-outline'} size={checkSize} color={agreementInvalid ? palette.destructive : agreed ? palette.primary : palette.mutedForeground} accessible={false} />
                    <Text dynamicTypeRamp="footnote" style={styles.agreementSentence}>我已阅读并同意</Text>
                  </Pressable>
                  {POLICIES.map(policy => (
                    <Pressable
                      key={policy.title}
                      accessibilityRole="link"
                      accessibilityLabel={policy.title}
                      onPress={() => openPolicy(policy)}
                      style={({ pressed }) => [styles.policyLink, pressed && styles.dimmed]}
                    >
                      <Text dynamicTypeRamp="footnote" style={styles.policyLabel}>《{policy.title}》</Text>
                    </Pressable>
                  ))}
                </View>
                {feedbackFor('agreement')}
                {feedbackFor('policy')}
              </View>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </GlassScreen>
  );
}

const useStyles = createStyles(palette => ({
  fill: { flex: 1 },
  scrollContent: { flexGrow: 1 },
  page: { width: '100%', maxWidth: 440, alignSelf: 'center', paddingHorizontal: 20, paddingBottom: 32 },
  dimmed: { opacity: DIMMED_OPACITY },
  brand: { alignItems: 'center', paddingTop: 8, paddingBottom: 24 },
  logo: { width: 108, height: 108 },
  title: { ...Typography.title1, marginBottom: 6, color: palette.foreground },
  mutedSubhead: { ...Typography.subhead, color: palette.mutedForeground },
  form: { gap: 16, padding: 20, borderRadius: 28 },
  field: { gap: 4 },
  phoneHeader: { flexDirection: 'row', alignItems: 'center' },
  // Keep the field in place when the clear button appears after the first digit.
  phoneHeaderStacked: { minHeight: MIN_TARGET },
  // gluestack's tva padding compiles to paddingInline, which outranks paddingHorizontal.
  phoneInput: { gap: 0, paddingInline: 0 },
  countryCode: { ...Typography.body, paddingHorizontal: 12, color: palette.foreground },
  inputDivider: { height: 20, width: 1, backgroundColor: palette.controlBorder },
  phoneField: { ...Typography.body, minWidth: 0, paddingInline: 12 },
  clearButton: { minHeight: MIN_TARGET, minWidth: MIN_TARGET, alignItems: 'center', justifyContent: 'center' },
  // 5pt + the 1pt border puts the bezel 6pt from the field's edge on every side.
  codeInput: { gap: 0, paddingLeft: 12, paddingRight: 5 },
  codeField: { ...Typography.body, minWidth: 0, paddingInline: 8 },
  // The touch target fills the field's height; the visible bezel is concentric with its 16pt corners.
  codeRequestButton: { minHeight: MIN_TARGET, flexShrink: 0, justifyContent: 'center' },
  codeRequestBezel: { minHeight: 36, alignItems: 'center', justifyContent: 'center', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 6, backgroundColor: palette.surface },
  // Below the field the button sits on the white card instead of the field's fill.
  codeRequestBezelStacked: { backgroundColor: palette.fill },
  codeRequestLabel: { ...Typography.footnoteEmphasized, color: palette.foreground },
  submitButton: { marginTop: 8, boxShadow: '0 1px 3px rgba(23, 23, 23, 0.1)' },
  feedback: { ...Typography.footnote, color: palette.mutedForeground },
  feedbackError: { color: palette.destructive },
  agreement: { marginTop: 12, paddingHorizontal: 20, gap: 4 },
  agreementRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center' },
  agreementToggle: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: MIN_TARGET, maxWidth: '100%' },
  agreementSentence: { ...Typography.footnote, flexShrink: 1, color: palette.mutedForeground },
  policyLink: { minHeight: MIN_TARGET, maxWidth: '100%', justifyContent: 'center' },
  policyLabel: { ...Typography.footnote, color: palette.selection },
}));
