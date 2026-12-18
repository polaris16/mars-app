import type { MenuAction } from '@expo/ui/community/menu';
import type { ReactNode } from 'react';
import { Alert, Pressable, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';

import { DIMMED_OPACITY } from '@/constants/interaction';

export type ActionMenuItem = {
  id: string;
  title: string;
  /** SF Symbol shown beside the title on iOS. */
  systemImage?: Extract<MenuAction['image'], string>;
  destructive?: boolean;
};

export type ActionMenuProps = {
  /** Shown above the actions on iOS. */
  title?: string;
  actions: ActionMenuItem[];
  onSelect: (id: string) => void;
  accessibilityLabel: string;
  disabled?: boolean;
  /** Size and shape of the trigger; keep it at least 44 × 44. */
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
};

/**
 * Fallback for platforms without a native menu (web): the same actions in an alert.
 * iOS and Android use `action-menu.native.tsx`.
 */
export function ActionMenu({ title, actions, onSelect, accessibilityLabel, disabled = false, style, children }: ActionMenuProps) {
  const open = () => {
    Alert.alert(title ?? accessibilityLabel, undefined, [
      ...actions.map(action => ({
        text: action.title,
        style: action.destructive ? ('destructive' as const) : undefined,
        onPress: () => onSelect(action.id),
      })),
      { text: '关闭', style: 'cancel' as const },
    ]);
  };
  return (
    <Pressable
      onPress={open}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={({ pressed }) => [style, pressed && styles.pressed]}
    >
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pressed: { opacity: DIMMED_OPACITY },
});
