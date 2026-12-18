import { NativeTabs } from 'expo-router/native-tabs';
import { usePalette } from '@/hooks/use-theme';
import { mainTabs } from '@/components/navigation/tab-items';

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
      {mainTabs.map(tab => (
        <NativeTabs.Trigger key={tab.name} name={tab.name} contentStyle={contentStyle} disableAutomaticContentInsets>
          <NativeTabs.Trigger.Label>{tab.title}</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Icon sf={{ default: tab.sfDefault, selected: tab.sfSelected }} renderingMode="template" />
        </NativeTabs.Trigger>
      ))}
    </NativeTabs>
  );
}
