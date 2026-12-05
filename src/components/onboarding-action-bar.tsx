import type { ReactNode } from 'react';
import { StyleSheet } from 'react-native';

import { ContentSurface } from '@/components/content-surface';

/** Bottom bar holding an onboarding page's primary action. */
export function OnboardingActionBar({ children }: { children: ReactNode }) {
  return <ContentSurface style={styles.bar}>{children}</ContentSurface>;
}

const styles = StyleSheet.create({
  bar: { padding: 12, marginHorizontal: 16, marginBottom: 12, borderRadius: 38 },
});
