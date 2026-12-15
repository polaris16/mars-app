import { NativeTabs } from 'expo-router/native-tabs';
import { usePalette } from '@/hooks/use-theme';

export default function IOSTabs() {
  const palette = usePalette();
  const contentStyle = { backgroundColor: palette.screen };
  return (
    <NativeTabs
      tintColor={palette.accent}
      iconColor={{ default: palette.mutedForeground, selected: palette.accent }}
      labelStyle={{
        default: { color: palette.mutedForeground },
        selected: { color: palette.accent },
      }}
      minimizeBehavior="never"
      disableTransparentOnScrollEdge
    >
      {/* Screens already manage their safe area and bottom content spacing. */}
      <NativeTabs.Trigger name="index" contentStyle={contentStyle} disableAutomaticContentInsets>
        <NativeTabs.Trigger.Label>首页</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'house', selected: 'house.fill' }} renderingMode="template" />
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="discover" contentStyle={contentStyle} disableAutomaticContentInsets>
        <NativeTabs.Trigger.Label>发现</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'safari', selected: 'safari.fill' }} renderingMode="template" />
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="message" contentStyle={contentStyle} disableAutomaticContentInsets>
        <NativeTabs.Trigger.Label>消息</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'bubble.left.and.bubble.right', selected: 'bubble.left.and.bubble.right.fill' }} renderingMode="template" />
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="profile" contentStyle={contentStyle} disableAutomaticContentInsets>
        <NativeTabs.Trigger.Label>我的</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: 'person', selected: 'person.fill' }} renderingMode="template" />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
