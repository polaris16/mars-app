
import { GlassSurface } from '@/components/ui/common/glass-surface';
import IOSTabs from '@/components/navigation/ios-tabs';
import { mainTabs } from '@/components/navigation/tab-items';
import { usePalette } from '@/hooks/use-theme';
import { Typography } from '@/constants/typography';
import { Tabs } from 'expo-router';
import { Platform, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export default function TabLayout() {
  return Platform.OS === 'ios' ? <IOSTabs /> : <GlassTabs />;
}

function GlassTabs() {
  const palette = usePalette();
  const insets = useSafeAreaInsets();
  const inactiveColor = palette.mutedForeground;
  return (
    <Tabs
      screenOptions={{
        headerShown: false,

        sceneStyle: {
          backgroundColor: palette.screen,
        },

        tabBarActiveTintColor: palette.accent,
        tabBarInactiveTintColor: inactiveColor,
        tabBarActiveBackgroundColor: 'rgba(128,128,128,0.2)',
        tabBarHideOnKeyboard: true,
        tabBarBackground: () => <GlassSurface style={styles.tabBarBackground} />,

        tabBarStyle: {
          position: 'absolute',
          bottom: Math.max(insets.bottom, 12),
          left: 20,
          right: 20,
          height: 58,
          borderRadius: 25,
          paddingTop: 4,
          paddingBottom: 4,
          paddingLeft: 4,
          paddingRight: 4,
          marginLeft: 12,
          marginRight: 12,
          backgroundColor: 'transparent',
          borderTopWidth: 0,
          elevation: 0,
          shadowOpacity: 0,
        },

        tabBarLabelStyle: {
          ...Typography.caption2,
          marginTop: 0,
        },

        tabBarItemStyle: {
            borderRadius: 25,
            overflow: 'hidden',
        },
      }}
    >
      {mainTabs.map(tab => {
        const TabIcon = tab.icon;
        return (
          <Tabs.Screen
            key={tab.name}
            name={tab.name}
            options={{
              title: tab.title,
              tabBarIcon: ({ color, focused }) => (
                <TabIcon
                  size={22}
                  color={typeof color === 'string' ? color : inactiveColor}
                  strokeWidth={focused ? 2.25 : 1.9}
                  accessible={false}
                />
              ),
            }}
          />
        );
      })}
    </Tabs>
  );
}

const styles = StyleSheet.create({
  tabBarBackground: { ...StyleSheet.absoluteFill, borderRadius: 30 },
});
