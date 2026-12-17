import { usePalette } from '@/hooks/use-theme';
import { Text, View } from 'react-native';

export default function ErrorScreen() {
  const palette = usePalette();

  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: palette.screen }}>
      <Text style={{ color: palette.foreground }}>error</Text>
    </View>
  );
}
