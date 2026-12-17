import { router } from 'expo-router';

export function redirectToError() {
  router.replace('/error');
}
