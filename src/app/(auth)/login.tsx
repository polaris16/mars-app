import { Palette } from '@/constants/colors';
import { DIMMED_OPACITY } from '@/constants/interaction';
import { Typography } from '@/constants/typography';
import { GlassScreen } from '@/components/glass-surface';
import { ContentSurface } from '@/components/content-surface';
import { useAuth } from '@/store/AuthContext';
import { loginWithPhoneCode, sendPhoneCode } from '@/services/authService';
import { router } from 'expo-router';
import { useInputHeight } from '@/hooks/use-input-height';

import { useEffect, useRef, useState } from 'react';
import { Keyboard, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions, type TextInputInstance } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Path, Rect } from 'react-native-svg';

import { Ionicons } from '@expo/vector-icons';

import { Checkbox, CheckboxIcon, CheckboxIndicator } from '@/components/ui/checkbox';
import { CheckIcon } from '@/components/ui/icon';
import { Input, InputField } from '@/components/ui/input';
import { Modal, ModalBackdrop, ModalBody, ModalContent, ModalFooter, ModalHeader } from '@/components/ui/modal';
import { BrandLogo } from '@/components/brand-logo';
import { DarkButton } from '@/components/dark-button';

const CODE_LENGTH = 6;
const POLICIES = ['用户协议', '隐私政策', '登录政策'] as const;
type Feedback = { message: string; field?: 'phone' | 'code' | 'agreement'; error?: boolean };

export default function LoginScreen() {
  const inputHeight = useInputHeight();
  const { fontScale, width } = useWindowDimensions();
  const stackedCodeButton = fontScale >= 1.5 || width < 360;
  const phoneInput = useRef<TextInputInstance>(null);
  const codeInput = useRef<TextInputInstance>(null);
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [agreed, setAgreed] = useState(false);
  const [requestedPhone, setRequestedPhone] = useState('');
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [sendingCode, setSendingCode] = useState(false);
  const [feedback, setFeedback] = useState<Feedback>();
  const [dialog, setDialog] = useState<{ title: string; message: string }>();
  const { login } = useAuth();
  const [submitting, setSubmitting] = useState(false);

  const phoneValid = /^1[3-9]\d{9}$/.test(phone);
  const codeRequested = phone === requestedPhone && phoneValid;

  useEffect(() => {
    if (secondsLeft <= 0) return;
    const timer = setTimeout(() => {
      setSecondsLeft(current => Math.max(current - 1, 0));
    }, 1000);
    return () => clearTimeout(timer);
  }, [secondsLeft]);

  function validatePhone() {
    if (phoneValid) return true;
    setFeedback({ message: '请输入有效的中国大陆手机号码', field: 'phone', error: true });
    phoneInput.current?.focus();
    return false;
  }

  async function requestCode() {
    if (!validatePhone() || sendingCode || secondsLeft > 0) return;
    try {
      setSendingCode(true);
      setFeedback(undefined);
      const response = await sendPhoneCode({ phone });
      setRequestedPhone(phone);
      setCode('');
      setSecondsLeft(response.expires_in);
      setFeedback({ message: response.message });
      codeInput.current?.focus();
    } catch (error) {
      setFeedback({
        message: error instanceof Error ? error.message : '验证码发送失败，请稍后重试',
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
      setFeedback({
        message: '请先阅读并同意用户协议、隐私政策及登录政策',
        field: 'agreement',
        error: true,
      });
      return;
    }

    // 2. 检查手机号
    if (!validatePhone()) return;

    // 3. 检查验证码请求状态
    if (!codeRequested || code.length !== CODE_LENGTH) {
      setFeedback({
        message: codeRequested
          ? '请输入6位短信验证码'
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
          id: String(response.user.id),
          nickname: response.user.display_name ?? `用户${phone.slice(-4)}`,
          avatar: response.user.avatar_url ?? '',
          profileCompleted: response.onboarding_completed,
          interestsCompleted: response.onboarding_completed,
          interests: [],
        },
        roles: [],
      });

      router.replace(response.onboarding_completed ? '/(tabs)' : '/(auth)/basic-info');

    } catch (error) {
      console.error('登录失败:', error);

      setFeedback({
        message: error instanceof Error ? error.message : '登录失败，请稍后重试',
        error: true,
      });
    } finally {
      setSubmitting(false);
    }
  }

  function showHelp() {
    setDialog({
      title: '登录帮助',
      message: '请确认手机号码填写正确后获取短信验证码。如未收到，请检查短信拦截设置，并在倒计时结束后重试。',
    });
  }

  function changePhone(value: string) {
    setPhone(value.replace(/\D/g, '').slice(0, 11));
    setCode('');
    setRequestedPhone('');
    setSecondsLeft(0);
    setFeedback(undefined);
  }

  const codeRequestDisabled = sendingCode || secondsLeft > 0;
  const codeRequestButton = (
    <Pressable accessibilityRole="button" disabled={codeRequestDisabled} onPress={requestCode} style={({ pressed }) => [styles.codeRequestButton, (pressed || codeRequestDisabled) && styles.codeRequestDimmed]}>
      <Text dynamicTypeRamp="footnote" style={styles.codeRequestLabel}>{sendingCode ? '发送中...' : secondsLeft > 0 ? `${secondsLeft}s 后重试` : '获取验证码'}</Text>
    </Pressable>
  );

  return (
    <GlassScreen>
      <SafeAreaView style={styles.fill}>
        <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'ios' ? 'padding' : Platform.OS === 'android' ? 'height' : undefined}>
          <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" showsVerticalScrollIndicator={false}>
            <View style={styles.page}>
              <View style={styles.toolbar}>
                <Pressable accessibilityRole="button" accessibilityLabel="遇到问题" onPress={showHelp} style={({ pressed }) => [styles.helpButton, pressed && styles.linkPressed]}>
                  <Ionicons name="help-circle-outline" size={16} color={Palette.mutedForeground} />
                  <Text dynamicTypeRamp="subheadline" style={styles.helpLabel}>遇到问题</Text>
                </Pressable>
              </View>

              <View style={styles.brand}>
                <View style={styles.logo}><BrandLogo /></View>
                <Text dynamicTypeRamp="title1" style={styles.title} accessibilityRole="header">美刻</Text>
                <Text dynamicTypeRamp="subheadline" style={styles.mutedSubhead}>尽享精彩生活</Text>
              </View>

              <ContentSurface style={styles.form}>
                <View style={styles.field}>
                  <Text dynamicTypeRamp="subheadline" style={styles.mutedSubhead}>手机号码</Text>
                  <Input style={[styles.phoneInput, { height: inputHeight }]} isInvalid={feedback?.field === 'phone'}>
                    <Pressable accessibilityRole="button" accessibilityLabel="国家或地区：中国大陆 +86" style={({ pressed }) => [styles.countryButton, pressed && styles.inputActionPressed]} onPress={() => setDialog({ title: '国家或地区', message: '中国大陆（+86）\n\n目前仅支持中国大陆手机号码登录。' })}>
                      <Text dynamicTypeRamp="body" style={styles.countryCode}>+86</Text>
                      <Svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke={Palette.mutedForeground} strokeWidth={2} accessible={false}><Path d="m7 10 5 5 5-5" strokeLinecap="round" strokeLinejoin="round" /></Svg>
                    </Pressable>
                    <View style={styles.inputDivider} />
                    <InputField style={styles.phoneField}
                      // The creator infers props as the ref type, but forwards a native TextInput.
                      ref={(input) => { phoneInput.current = input as unknown as TextInputInstance | null; }}
                      accessibilityLabel="手机号码，中国大陆 +86"
                      autoComplete="tel-national"
                      placeholderTextColor={Palette.placeholder}
                      keyboardType="phone-pad"
                      maxLength={11}
                      onChangeText={changePhone}
                      placeholder="请输入手机号码"
                      value={phone}
                    />
                    {phone.length > 0 && (
                      <Pressable accessibilityRole="button" accessibilityLabel="清除手机号码" style={({ pressed }) => [styles.clearButton, pressed && styles.inputActionPressed]} onPress={() => { changePhone(''); phoneInput.current?.focus(); }}>
                        <Ionicons name="close-circle-outline" size={18} color={Palette.placeholder} />
                      </Pressable>
                    )}
                  </Input>
                </View>

                <View style={styles.field}>
                  <View style={styles.codeLabelRow}>
                    <Text dynamicTypeRamp="subheadline" style={styles.mutedSubhead}>短信验证码</Text>
                    <Pressable accessibilityRole="button" onPress={showHelp} style={({ pressed }) => [styles.codeHelpButton, pressed && styles.linkPressed]}>
                      <Text dynamicTypeRamp="footnote" style={styles.codeHelpLabel}>收不到验证码？</Text>
                    </Pressable>
                  </View>
                  <Input style={[styles.codeInput, { height: inputHeight }]} isInvalid={feedback?.field === 'code'}>
                    <Svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke={Palette.placeholder} strokeWidth={1.8} accessible={false}>
                      <Path d="M12 3 3.5 6.5V12c0 5 4.5 8 8.5 9 4-1 8.5-4 8.5-9V6.5L12 3Z" strokeLinejoin="round" />
                      <Rect x={8.5} y={10} width={7} height={6} rx={1.5} /><Path d="M10 10V8a2 2 0 0 1 4 0v2" />
                    </Svg>
                    <InputField style={styles.codeField}
                      ref={(input) => { codeInput.current = input as unknown as TextInputInstance | null; }}
                      accessibilityLabel="短信验证码"
                      autoComplete={Platform.OS === 'android' ? 'sms-otp' : 'one-time-code'}
                      placeholderTextColor={Palette.placeholder}
                      keyboardType="number-pad"
                      maxLength={CODE_LENGTH}
                      onChangeText={(value) => {
                        setCode(value.replace(/\D/g, '').slice(0, CODE_LENGTH));
                        setFeedback(undefined);
                      }}
                      onSubmitEditing={submit}
                      placeholder="请输入6位验证码"
                      value={code}
                    />
                    {!stackedCodeButton && codeRequestButton}
                  </Input>
                  {stackedCodeButton && codeRequestButton}
                </View>

                <DarkButton
                  size="large"
                  label={submitting ? '登录中...' : '立即登录'}
                  trailingIcon={submitting ? undefined : 'arrow-forward'}
                  style={styles.submitButton}
                  onPress={submit}
                  disabled={submitting || code.length !== CODE_LENGTH}
                />
                {feedback && feedback.field !== 'agreement' && (
                  <Text dynamicTypeRamp="footnote" style={[styles.feedback, feedback.error && styles.feedbackError]} accessibilityLiveRegion="polite">{feedback.message}</Text>
                )}
              </ContentSurface>

              <View style={styles.agreement}>
                <View style={styles.agreementRow}>
                  <Checkbox accessibilityLabel="我已阅读并同意用户协议、隐私政策及登录政策" style={styles.checkbox} isInvalid={feedback?.field === 'agreement'} isChecked={agreed} value="agreement" onChange={(checked) => { setAgreed(checked); if (feedback?.field === 'agreement') setFeedback(undefined); }}>
                    <CheckboxIndicator style={styles.checkboxIndicator}><CheckboxIcon as={CheckIcon} /></CheckboxIndicator>
                  </Checkbox>
                  <View style={styles.agreementText}>
                    <Text dynamicTypeRamp="footnote" style={styles.agreementLabel}>我已阅读并同意</Text>
                    <View style={styles.policies}>
                      {POLICIES.map(policy => (
                        <Pressable key={policy} accessibilityRole="button" accessibilityLabel={`查看${policy}`} style={({ pressed }) => [styles.policy, pressed && styles.linkPressed]} onPress={() => setDialog({ title: policy, message: `当前为登录页面演示，正式《${policy}》尚未配置。上线前需接入完整的政策正文。` })}>
                          <Text dynamicTypeRamp="footnote" style={styles.policyLabel}>《{policy}》</Text>
                        </Pressable>
                      ))}
                    </View>
                  </View>
                </View>
                {feedback?.field === 'agreement' && <Text dynamicTypeRamp="footnote" style={styles.agreementError} accessibilityLiveRegion="polite">{feedback.message}</Text>}
              </View>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>

      <Modal isOpen={!!dialog} onClose={() => setDialog(undefined)} size="sm">
        <ModalBackdrop />
        <ModalContent style={styles.dialog}>
          <ModalHeader><Text dynamicTypeRamp="headline" style={styles.dialogTitle} accessibilityRole="header">{dialog?.title}</Text></ModalHeader>
          <ModalBody><Text dynamicTypeRamp="body" style={styles.dialogMessage}>{dialog?.message}</Text></ModalBody>
          <ModalFooter><DarkButton size="large" label="我知道了" onPress={() => setDialog(undefined)} /></ModalFooter>
        </ModalContent>
      </Modal>
    </GlassScreen>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  scrollContent: { flexGrow: 1 },
  page: { width: '100%', maxWidth: 440, minHeight: 620, flex: 1, alignSelf: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingBottom: 32 },
  toolbar: { height: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end' },
  helpButton: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 8 },
  helpLabel: { ...Typography.subheadEmphasized, color: Palette.mutedForeground },
  linkPressed: { opacity: DIMMED_OPACITY },
  brand: { alignItems: 'center', paddingVertical: 16 },
  logo: { marginBottom: 16 },
  title: { ...Typography.title1, marginBottom: 4, color: Palette.foreground },
  mutedSubhead: { ...Typography.subhead, color: Palette.mutedForeground },
  form: { gap: 16, padding: 20, borderRadius: 28 },
  field: { gap: 4 },
  // gluestack's tva padding compiles to paddingInline, which outranks paddingHorizontal.
  phoneInput: { gap: 0, borderRadius: 16, paddingInline: 0 },
  countryButton: { height: '100%', flexDirection: 'row', alignItems: 'center', gap: 4, paddingLeft: 12, paddingRight: 8 },
  countryCode: { ...Typography.body, color: Palette.foreground },
  inputActionPressed: { backgroundColor: Palette.fill },
  inputDivider: { height: 20, width: 1, backgroundColor: Palette.border },
  phoneField: { ...Typography.body, minWidth: 0, paddingInline: 12 },
  clearButton: { height: '100%', minWidth: 44, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 },
  codeLabelRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 8 },
  codeHelpButton: { minHeight: 44, justifyContent: 'center', paddingVertical: 8 },
  codeHelpLabel: { ...Typography.footnoteEmphasized, color: Palette.mutedForeground },
  codeInput: { gap: 0, borderRadius: 16, paddingLeft: 12, paddingRight: 4 },
  codeField: { ...Typography.body, minWidth: 0, paddingInline: 8 },
  codeRequestButton: { minHeight: 44, flexShrink: 0, alignItems: 'center', justifyContent: 'center', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 8, backgroundColor: Palette.muted },
  codeRequestDimmed: { opacity: DIMMED_OPACITY },
  codeRequestLabel: { ...Typography.footnoteEmphasized, color: Palette.foreground },
  submitButton: { marginTop: 8, boxShadow: '0 1px 3px rgba(23, 23, 23, 0.1)' },
  feedback: { ...Typography.footnote, color: Palette.mutedForeground },
  feedbackError: { color: Palette.destructive },
  agreement: { marginTop: 32, alignItems: 'center', gap: 12, paddingHorizontal: 8, paddingBottom: 12, paddingTop: 16 },
  agreementRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'center', gap: 8 },
  checkbox: { minHeight: 44, minWidth: 44, justifyContent: 'center' },
  checkboxIndicator: { boxShadow: 'none' },
  agreementText: { minWidth: 0, flex: 1 },
  agreementLabel: { ...Typography.footnote, minHeight: 44, paddingVertical: 12, color: Palette.mutedForeground },
  policies: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 8 },
  policy: { minHeight: 44, justifyContent: 'center', paddingVertical: 8 },
  policyLabel: { ...Typography.footnoteEmphasized, color: Palette.foreground, textDecorationLine: 'underline' },
  agreementError: { ...Typography.footnote, textAlign: 'center', color: Palette.destructive },
  dialog: { width: '90%', maxWidth: 360, borderRadius: 16 },
  dialogTitle: { ...Typography.headline, color: Palette.foreground },
  dialogMessage: { ...Typography.body, color: Palette.mutedForeground },
});
