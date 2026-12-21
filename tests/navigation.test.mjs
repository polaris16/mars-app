import assert from 'node:assert/strict';
import { createRequire, register } from 'node:module';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

register('./recording-platform.mjs', import.meta.url);
const { sessionRedirect } = await import('@/features/auth/onboarding-route');

// 直接用当前 SDK 解析路由名，不加载需要设备环境的页面组件。
const require = createRequire(import.meta.url);
const { getRoutes } = require('expo-router/build/getRoutes');
const { stripInvisibleSegmentsFromPath } = require('expo-router/build/matchers');
const { default: requireContext } = require('expo-router/build/testing-library/require-context-ponyfill');
const app = requireContext(fileURLToPath(new URL('../src/app/', import.meta.url)));

function routesFor(platform) {
  return getRoutes(app, { platform, ignoreEntryPoints: true, skipGenerated: true }).children;
}

function homeScreens(routes, prefix = '') {
  return routes.flatMap(screen => {
    const path = prefix + screen.route;
    if (screen.type === 'layout') return homeScreens(screen.children, `${path}/`);
    return stripInvisibleSegmentsFromPath(path) === '' ? [path] : [];
  });
}

const guest = { initialized: true, token: null, user: null, roles: [], currentRole: null };
const user = { id: '7', nickname: '测试', profileCompleted: true, interestsCompleted: true };
const complete = { ...guest, token: 'test-only', user };

test('三端只有 Tab 首页对应 /，发现、消息和我的各自有独立路由', () => {
  for (const platform of ['ios', 'android', 'web']) {
    const routes = routesFor(platform);
    assert.deepEqual(homeScreens(routes), ['(tabs)/index']);
    const tabs = routes.find(screen => screen.route === '(tabs)');
    assert.deepEqual(tabs.children.map(screen => screen.route).sort(), ['discover', 'index', 'message', 'profile']);
  }
});

test('会话恢复期间不跳转；访客进入 Tab 或二级页先登录，错误页可直接打开', () => {
  const roots = routesFor('ios').map(screen => screen.route);
  assert.ok(roots.includes('error/index'));
  assert.ok(roots.includes('(auth)'));
  for (const screen of roots) {
    assert.equal(sessionRedirect(screen, { ...guest, initialized: false }), null);
    const expected = ['error/index', '(auth)'].includes(screen) ? null : '/(auth)/login';
    assert.equal(sessionRedirect(screen, guest), expected, screen);
  }
  assert.equal(sessionRedirect('(tabs)', { ...guest, token: 'test-only' }), '/(auth)/login');
});

test('恢复引导按资料、兴趣、角色依次分流，引导内部允许返回上一步', () => {
  const roles = [{ id: '1', name: '角色一' }, { id: '2', name: '角色二' }];
  const multiRole = { ...complete, roles };
  const needsInterests = { ...multiRole, user: { ...user, interestsCompleted: false } };
  const needsProfile = { ...needsInterests, user: { ...needsInterests.user, profileCompleted: false } };
  for (const [session, expected] of [
    [needsProfile, '/(auth)/basic-info'],
    [needsInterests, '/(auth)/interests'],
    [multiRole, '/(auth)/role-select'],
  ]) {
    assert.equal(sessionRedirect('(tabs)', session), expected);
    assert.equal(sessionRedirect('recorder/list', session), expected);
    assert.equal(sessionRedirect('(auth)', session), null);
  }
  assert.equal(sessionRedirect('(auth)', { ...multiRole, currentRole: roles[1] }), '/(tabs)');
});

test('已完成引导只从登录流程回到首页，不覆盖资料编辑或其他深链', () => {
  for (const { route } of routesFor('android')) {
    assert.equal(sessionRedirect(route, complete), route === '(auth)' ? '/(tabs)' : null, route);
  }
});
