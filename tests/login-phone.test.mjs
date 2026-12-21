import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  codeStatus,
  loginError,
  nationalNumber,
  normalizeCode,
  phoneError,
  secondsUntilResend,
  toLoginSession,
} from '../src/features/auth/phone-login.ts';

const phone = '13800138000';
const otherPhone = '19900000000';

test('粘贴手机号时去掉分隔符和完整号码前的国家码，验证码只保留前六位数字', () => {
  assert.equal(nationalNumber('+86 138 0013 8000'), phone);
  assert.equal(nationalNumber('0086-138-0013-8000'), phone);
  assert.equal(nationalNumber('86138'), '86138');
  assert.equal(nationalNumber(`${phone}9`), phone);
  assert.equal(normalizeCode(' 01-23a4567'), '012345');
  assert.equal(phoneError(phone), undefined);
  assert.equal(phoneError(otherPhone), undefined);
  assert.equal(phoneError('12800138000')?.field, 'phone');
  assert.equal(phoneError('1380013800')?.field, 'phone');
});

test('编辑号码保留验证码和原倒计时，另一个有效号码可立即重发，改回后恢复等待', () => {
  assert.deepEqual(codeStatus(phone, '', 0), { available: false, resendWait: 0 });
  for (const value of [phone, phone.slice(0, -1), '', '12800138000']) {
    assert.deepEqual(codeStatus(value, phone, 30), { available: true, resendWait: 30 });
  }
  assert.deepEqual(codeStatus(otherPhone, phone, 25), { available: false, resendWait: 0 });
  assert.deepEqual(codeStatus(phone, phone, 20), { available: true, resendWait: 20 });
  assert.deepEqual(codeStatus(phone, phone, 0), { available: true, resendWait: 0 });
});

test('按截止时间向上取整剩余秒数，后台停留超过截止时间后归零', () => {
  assert.equal(secondsUntilResend(60000, 1000), 59);
  assert.equal(secondsUntilResend(60000, 58999), 2);
  assert.equal(secondsUntilResend(60000, 59999), 1);
  assert.equal(secondsUntilResend(60000, 60000), 0);
  assert.equal(secondsUntilResend(60000, 90000), 0);
});

test('先检查协议和号码，再区分未请求、已换号、验证码不足六位', () => {
  const form = { phone, requestedPhone: phone, code: '012345', agreed: true };
  assert.deepEqual(loginError({ ...form, agreed: false, phone: '' }), {
    field: 'agreement', message: '请先阅读并同意用户协议和隐私政策',
  });
  assert.deepEqual(loginError({ ...form, phone: '' }), {
    field: 'phone', message: '请输入有效的中国大陆手机号码',
  });
  assert.deepEqual(loginError({ ...form, requestedPhone: '' }), { field: 'code', message: '请先获取验证码' });
  assert.deepEqual(loginError({ ...form, phone: otherPhone }), { field: 'code', message: '手机号码已更改，请重新获取验证码' });
  assert.deepEqual(loginError({ ...form, code: '01234' }), { field: 'code', message: '请输入6位短信验证码' });
  assert.equal(loginError(form), undefined);
});

test('登录会话保留昵称和头像的缺省值，两项完成状态都取自 onboarding_completed', () => {
  const response = {
    access_token: 'test-only',
    onboarding_completed: false,
    user: { user_id: 7, display_name: null, avatar_url: null },
  };
  assert.deepEqual(toLoginSession(response, phone), {
    token: 'test-only',
    roles: [],
    user: {
      id: '7', nickname: '用户8000', avatar: '', interests: [],
      profileCompleted: false, interestsCompleted: false,
    },
  });
  const { user } = toLoginSession({
    ...response,
    onboarding_completed: true,
    user: { ...response.user, display_name: '测试', avatar_url: 'avatar' },
  }, phone);
  assert.equal(user.nickname, '测试');
  assert.equal(user.avatar, 'avatar');
  assert.equal(user.profileCompleted, true);
  assert.equal(user.interestsCompleted, true);
});
