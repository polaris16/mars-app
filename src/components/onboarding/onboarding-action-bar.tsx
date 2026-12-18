import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { ContentSurface } from '@/components/ui/common/content-surface';

/** Bottom bar holding an onboarding page's primary action. */
export function OnboardingActionBar({ children, transparent = false }: { children: ReactNode; transparent?: boolean }) {
  const Container = transparent ? View : ContentSurface;
  return <Container style={styles.bar}>{children}</Container>;
}

const styles = StyleSheet.create({
  bar: { padding: 12, marginHorizontal: 16, marginBottom: 12, borderRadius: 38 },
});
