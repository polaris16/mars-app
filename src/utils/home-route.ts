export type HomeRoute = '/(tabs)';

/** Every identity uses the same tab shell. The home tab changes its content. */
export function homeRouteFor(): HomeRoute {
  return '/(tabs)';
}
