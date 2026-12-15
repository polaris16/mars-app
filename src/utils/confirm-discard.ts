import { ActionSheetIOS, Alert, Platform } from 'react-native';

type DiscardConfirmation = {
  title: string;
  message?: string;
  /** The destructive choice, such as “放弃录音”. */
  discardLabel: string;
  /** The choice that goes back to what the user was doing, such as “继续录音”. */
  keepLabel: string;
  onDiscard: () => void;
};

/**
 * Asks before something the user made is thrown away. On iOS this is an action sheet,
 * the system's way of confirming an action the user started themselves.
 */
export function confirmDiscard({ title, message, discardLabel, keepLabel, onDiscard }: DiscardConfirmation) {
  if (Platform.OS === 'ios') {
    ActionSheetIOS.showActionSheetWithOptions(
      { title, message, options: [discardLabel, keepLabel], destructiveButtonIndex: 0, cancelButtonIndex: 1 },
      index => {
        if (index === 0) onDiscard();
      },
    );
    return;
  }
  if (Platform.OS === 'web') {
    // React Native's Alert does nothing on web.
    if (globalThis.confirm([title, message].filter(Boolean).join('\n'))) onDiscard();
    return;
  }
  Alert.alert(title, message, [
    { text: keepLabel, style: 'cancel' },
    { text: discardLabel, style: 'destructive', onPress: onDiscard },
  ]);
}
