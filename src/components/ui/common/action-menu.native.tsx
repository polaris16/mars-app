import { MenuView, type MenuAction } from '@expo/ui/community/menu';
import { View } from 'react-native';

import type { ActionMenuProps } from './action-menu';

/** A menu that opens from its trigger: SwiftUI `Menu` on iOS, a Compose dropdown on Android. */
export function ActionMenu({ title, actions, onSelect, accessibilityLabel, disabled = false, style, children }: ActionMenuProps) {
  const trigger = (
    <View
      accessible
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled }}
      style={style}
    >
      {children}
    </View>
  );
  // The native menu has no disabled state of its own, so an unavailable trigger is drawn without it.
  if (disabled) return trigger;

  const menuActions: MenuAction[] = actions.map(action => ({
    id: action.id,
    title: action.title,
    image: action.systemImage,
    attributes: action.destructive ? { destructive: true } : undefined,
  }));
  return (
    <MenuView title={title} actions={menuActions} onPressAction={event => onSelect(event.nativeEvent.event)} style={style}>
      {trigger}
    </MenuView>
  );
}
