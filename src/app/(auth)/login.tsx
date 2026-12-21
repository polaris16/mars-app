import { Image } from 'expo-image';
import { router } from 'expo-router';
import { openBrowserAsync } from 'expo-web-browser';
import { Check, CircleX, ShieldLock } from 'lucide-react-native';
import { useRef } from 'react';
import { Keyboard, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View, useWindowDimensions, type TextInputInstance } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ContentSurface } from '@/components/ui/common/content-surface';
import { DarkButton } from '@/components/ui/common/dark-button';
import { GlassScreen } from '@/components/ui/common/glass-surface';
import { Checkbox, CheckboxIcon, CheckboxIndicator, CheckboxLabel } from '@/components/ui/gluestack/checkbox';
import { Divider } from '@/components/ui/gluestack/divider';
import { Input, InputField } from '@/components/ui/gluestack/input';
import { Link, LinkText } from '@/components/ui/gluestack/link';
import { DIMMED_OPACITY } from '@/constants/interaction';
import { Typography } from '@/constants/typography';
import { usePhoneLogin, type LoginFeedback } from '@/features/auth/use-phone-login';
import { useAccessibility } from '@/hooks/use-accessibility';
import { useInputHeight } from '@/hooks/use-input-height';
import { createStyles, usePalette } from '@/hooks/use-theme';
import { redirectToError } from '@/utils/redirect-to-error';

const MIN_TARGET = 44;
const CHECK_SIZE = 22;
const POLICIES = [
  { title: '用户协议', url: process.env.EXPO_PUBLIC_USER_AGREEMENT_URL?.trim() },
  { title: '隐私政策', url: process.env.EXPO_PUBLIC_PRIVACY_POLICY_URL?.trim() },
];

export default function LoginScreen() {
  const styles = useStyles();
  const palette = usePalette();
  const inputHeight = useInputHeight();
  const { fontScale, width } = useWindowDimensions();
  const { highContrast } = useAccessibility();
  // Reserve the full row for digits on narrow screens and at larger text sizes.
  const stackedFields = width < 360 || fontScale >= 1.2;
  const checkSize = Math.round(CHECK_SIZE * Math.min(fontScale, 2));
  const checkIconSize = Math.round(13 * Math.min(fontScale, 2));
  const phoneInput = useRef<TextInputInstance>(null);
  const codeInput = useRef<TextInputInstance>(null);
  const { phone, code, agreement, codeRequest, feedback, setPolicyError, submitting, submit } = usePhoneLogin({
    phoneInput,
    codeInput,
    onNeedsProfile: () => router.push('/(auth)/basic-info'),
    onError: redirectToError,
  });

  async function openPolicy({ title, url }: (typeof POLICIES)[number]) {
    Keyboard.dismiss();
    if (!url?.startsWith('https://')) {
      setPolicyError(`《${title}》暂不可用`);
      return;
    }
    setPolicyError(undefined);
    try {
      await openBrowserAsync(url);
    } catch {
      redirectToError();
    }
  }

  function feedbackFor(field: LoginFeedback['field']) {
    if (!feedback || feedback.field !== field) return null;
    return <Text dynamicTypeRamp="footnote" style={[styles.feedback, feedback.error && styles.feedbackError]} accessibilityLiveRegion="polite">{feedback.message}</Text>;
  }

  // The filled fields have no outline at rest; an error or Increase Contrast shows the 1pt border.
  // Inline, because on web the Input's own border class overrides a StyleSheet color.
  const fieldFrame = (invalid: boolean) => ({
    height: inputHeight,
    borderColor: invalid ? palette.destructive : highContrast ? palette.primary : 'transparent',
  });

  const clearPhoneButton = phone.value.length > 0 && (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="清除手机号码"
      disabled={submitting}
      style={({ pressed }) => [styles.clearButton, pressed && styles.dimmed]}
      onPress={() => { phone.onChange(''); phoneInput.current?.focus(); }}
    >
      <CircleX size={20} color={palette.mutedForeground} strokeWidth={2} accessible={false} />
    </Pressable>
  );

  const codeRequestLabel = codeRequest.sending
    ? '发送中...'
    : codeRequest.resendWait > 0 ? `${codeRequest.resendWait}s 后重试` : '获取验证码';
  const codeRequestButton = (
    <Pressable
      accessibilityRole="button"
      disabled={codeRequest.disabled}
      onPress={codeRequest.send}
      style={({ pressed }) => [styles.codeRequestButton, (pressed || codeRequest.disabled) && styles.dimmed]}
    >
      <View style={[styles.codeRequestBezel, stackedFields && styles.codeRequestBezelStacked]}>
        <Text dynamicTypeRamp="footnote" style={styles.codeRequestLabel}>{codeRequestLabel}</Text>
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
                  <Input style={[styles.phoneInput, fieldFrame(phone.invalid)]} isInvalid={phone.invalid}>
                    {/* Only mainland numbers are supported, so the prefix is a label; the field's own label reads it out. */}
                    {!stackedFields && (
                      <>
                        <Text dynamicTypeRamp="body" style={styles.countryCode} accessibilityElementsHidden importantForAccessibility="no">+86</Text>
                        <Divider orientation="vertical" style={styles.inputDivider} />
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
                      onChangeText={phone.onChange}
                      placeholder="请输入手机号码"
                      value={phone.value}
                    />
                    {!stackedFields && clearPhoneButton}
                  </Input>
                  {feedbackFor('phone')}
                </View>

                <View style={styles.field}>
                  <Text dynamicTypeRamp="subheadline" style={styles.mutedSubhead}>短信验证码</Text>
                  <Input style={[styles.codeInput, fieldFrame(code.invalid)]} isInvalid={code.invalid}>
                    <ShieldLock size={20} color={palette.placeholder} strokeWidth={2} accessible={false} style={!code.available && styles.dimmed} />
                    {/* Not dimmed while unavailable: the placeholder is the instruction and has to stay readable. */}
                    <InputField style={styles.codeField}
                      ref={(input) => { codeInput.current = input as unknown as TextInputInstance | null; }}
                      accessibilityLabel="短信验证码"
                      accessibilityState={{ disabled: !code.available }}
                      editable={code.available && !submitting}
                      autoComplete={Platform.OS === 'android' ? 'sms-otp' : 'one-time-code'}
                      placeholderTextColor={palette.mutedForeground}
                      keyboardType="number-pad"
                      maxLength={code.maxLength}
                      onChangeText={code.onChange}
                      onSubmitEditing={submit}
                      placeholder={code.available ? '请输入6位验证码' : '请先获取验证码'}
                      value={code.value}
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
                  disabled={!code.complete}
                />
                {feedbackFor(undefined)}
              </ContentSurface>

              <View style={styles.agreement}>
                <View style={styles.agreementRow}>
                  <Checkbox
                    value="agreement"
                    isChecked={agreement.checked}
                    isInvalid={agreement.invalid}
                    onChange={agreement.onChange}
                    accessibilityLabel="我已阅读并同意用户协议和隐私政策"
                    style={styles.agreementToggle}
                  >
                    <CheckboxIndicator shape="circle" style={{ width: checkSize, height: checkSize }}>
                      <CheckboxIcon as={Check} width={checkIconSize} height={checkIconSize} />
                    </CheckboxIndicator>
                    <CheckboxLabel dynamicTypeRamp="footnote" style={styles.agreementSentence}>我已阅读并同意</CheckboxLabel>
                  </Checkbox>
                  {POLICIES.map(policy => (
                    <Link
                      key={policy.title}
                      accessibilityLabel={policy.title}
                      onPress={() => openPolicy(policy)}
                      style={styles.policyLink}
                    >
                      <LinkText>《{policy.title}》</LinkText>
                    </Link>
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
  policyLink: { maxWidth: '100%' },
}));
