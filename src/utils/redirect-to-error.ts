import { router } from 'expo-router';

let showingError = false;

/** Leave the current screen for the error page. Callers in the UI decide when this happens. */
export function redirectToError() {
  if (showingError) return;
  showingError = true;
  router.replace('/error');
}

export function markErrorScreenClosed() {
  showingError = false;
}
