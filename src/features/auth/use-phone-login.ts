import { useEffect, useRef, useState, type RefObject } from 'react';
import { AccessibilityInfo, Keyboard, Platform, type TextInputInstance } from 'react-native';

import { loginWithPhoneCode, sendPhoneCode } from '@/services/authService';
import { useAuth } from '@/store/AuthContext';
import {
  CODE_LENGTH,
  codeStatus,
  loginError,
  nationalNumber,
  normalizeCode,
  phoneError,
  secondsUntilResend,
  toLoginSession,
  type LoginError,
} from './phone-login';

type PhoneLoginOptions = {
  phoneInput: RefObject<TextInputInstance | null>;
  codeInput: RefObject<TextInputInstance | null>;
  onNeedsProfile: () => void;
  onError: () => void;
};

export type LoginFeedback = { message: string; field?: LoginError['field'] | 'policy'; error?: boolean };

function useResendCountdown() {
  const [resendAt, setResendAt] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(0);

  // Count from the clock because timers stop while the app is in the background.
  useEffect(() => {
    if (!resendAt) return;
    const timer = setInterval(() => {
      const left = secondsUntilResend(resendAt, Date.now());
      setSecondsLeft(left);
      if (left === 0) clearInterval(timer);
    }, 1000);
    return () => clearInterval(timer);
  }, [resendAt]);

  function startCountdown(seconds: number) {
    setResendAt(Date.now() + seconds * 1000);
    setSecondsLeft(seconds);
  }

  return { secondsLeft, startCountdown };
}

export function usePhoneLogin({ phoneInput, codeInput, onNeedsProfile, onError }: PhoneLoginOptions) {
  const { login } = useAuth();
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [agreed, setAgreed] = useState(false);
  const latestPhone = useRef(phone);
  const [requestedPhone, setRequestedPhone] = useState('');
  const { secondsLeft, startCountdown } = useResendCountdown();
  const [sendingCode, setSendingCode] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<LoginFeedback>();
  const [codeFocusRequests, setCodeFocusRequests] = useState(0);

  const { available, resendWait } = codeStatus(phone, requestedPhone, secondsLeft);
  const requestDisabled = sendingCode || submitting || resendWait > 0;
  const agreementInvalid = feedback?.field === 'agreement';

  // A non-editable field can't take focus until the render that makes it editable.
  useEffect(() => {
    if (codeFocusRequests > 0) codeInput.current?.focus();
  }, [codeFocusRequests, codeInput]);

  function showFeedback(next: LoginFeedback) {
    setFeedback(next);
    // accessibilityLiveRegion only works on Android; VoiceOver needs an explicit announcement.
    if (Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(next.message);
  }

  function showValidationError(error: LoginError) {
    if (error.field === 'agreement') Keyboard.dismiss();
    showFeedback({ ...error, error: true });
    if (error.field === 'phone') phoneInput.current?.focus();
    if (error.field === 'code') codeInput.current?.focus();
  }

  function changePhone(value: string) {
    const next = nationalNumber(value);
    if (next === phone) return;
    latestPhone.current = next;
    setPhone(next);
    setFeedback(undefined);
  }

  function changeCode(value: string) {
    setCode(normalizeCode(value));
    setFeedback(undefined);
  }

  function changeAgreement(checked: boolean) {
    setAgreed(checked);
    if (agreementInvalid) setFeedback(undefined);
  }

  function setPolicyError(message: string | undefined) {
    if (message) showFeedback({ field: 'policy', error: true, message });
    else if (feedback?.field === 'policy') setFeedback(undefined);
  }

  async function requestCode() {
    const error = phoneError(phone);
    if (error) return showValidationError(error);
    if (requestDisabled) return;

    try {
      setSendingCode(true);
      setFeedback(undefined);
      const response = await sendPhoneCode({ phone });
      // Remember the wait for the original number even if the user edited it while sending.
      setRequestedPhone(phone);
      startCountdown(response.expires_in);
      if (latestPhone.current !== phone) return;
      setCode('');
      showFeedback({ message: response.message, field: 'code' });
      setCodeFocusRequests(count => count + 1);
    } catch {
      if (latestPhone.current === phone) onError();
    } finally {
      setSendingCode(false);
    }
  }

  async function submit() {
    if (submitting) return;
    const error = loginError({ phone, requestedPhone, code, agreed });
    if (error) return showValidationError(error);

    try {
      Keyboard.dismiss();
      setSubmitting(true);
      setFeedback(undefined);
      const response = await loginWithPhoneCode({ phone, code });
      await login(toLoginSession(response, phone));
      // New users can return to this screen during onboarding; don't retain the used code.
      if (!response.onboarding_completed) {
        setCode('');
        onNeedsProfile();
      }
    } catch {
      onError();
    } finally {
      setSubmitting(false);
    }
  }

  return {
    phone: { value: phone, onChange: changePhone, invalid: feedback?.field === 'phone' },
    code: {
      value: code,
      onChange: changeCode,
      invalid: feedback?.field === 'code' && !!feedback.error,
      available,
      maxLength: CODE_LENGTH,
      complete: code.length === CODE_LENGTH,
    },
    agreement: { checked: agreed, onChange: changeAgreement, invalid: agreementInvalid },
    codeRequest: { send: requestCode, sending: sendingCode, disabled: requestDisabled, resendWait },
    feedback,
    setPolicyError,
    submitting,
    submit,
  };
}
