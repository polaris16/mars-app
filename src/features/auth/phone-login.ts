import type { LoginResponse, LoginSession } from '@/types/user';

const PHONE_LENGTH = 11;
export const CODE_LENGTH = 6;

export type LoginError = { field: 'phone' | 'code' | 'agreement'; message: string };

type LoginForm = {
  phone: string;
  requestedPhone: string;
  code: string;
  agreed: boolean;
};

/** Autofill and paste can add the country code and separators, e.g. "+86 138 0013 8000". */
export function nationalNumber(value: string) {
  const digits = value.replace(/\D/g, '');
  const national = digits.length > PHONE_LENGTH ? digits.replace(/^(?:00)?86/, '') : digits;
  return national.slice(0, PHONE_LENGTH);
}

export function normalizeCode(value: string) {
  return value.replace(/\D/g, '').slice(0, CODE_LENGTH);
}

function isValidPhone(phone: string) {
  return /^1[3-9]\d{9}$/.test(phone);
}

export function codeStatus(phone: string, requestedPhone: string, secondsLeft: number) {
  // Keep the old code and wait while editing. Only another valid number can request one immediately.
  const available = requestedPhone !== '' && (phone === requestedPhone || !isValidPhone(phone));
  return { available, resendWait: available ? secondsLeft : 0 };
}

export function secondsUntilResend(resendAt: number, now: number) {
  return Math.max(0, Math.ceil((resendAt - now) / 1000));
}

export function phoneError(phone: string): LoginError | undefined {
  if (!isValidPhone(phone)) return { field: 'phone', message: '请输入有效的中国大陆手机号码' };
}

export function loginError({ phone, requestedPhone, code, agreed }: LoginForm): LoginError | undefined {
  if (!agreed) return { field: 'agreement', message: '请先阅读并同意用户协议和隐私政策' };
  const invalidPhone = phoneError(phone);
  if (invalidPhone) return invalidPhone;
  if (phone !== requestedPhone) {
    return { field: 'code', message: requestedPhone ? '手机号码已更改，请重新获取验证码' : '请先获取验证码' };
  }
  if (code.length !== CODE_LENGTH) return { field: 'code', message: '请输入6位短信验证码' };
}

export function toLoginSession(response: LoginResponse, phone: string): LoginSession {
  return {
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
  };
}
