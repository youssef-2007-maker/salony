// Keeps the strip at the bottom edge of the web app (see #edge-bottom in
// public/index.html) the same colour as whatever sits at the bottom of the
// current screen, so iOS paints the area below the app to match.
import { Platform } from 'react-native';
import { colors } from '../theme/colors';

const TAB_NAVIGATORS = new Set(['Tabs', 'BarberTabs']);

function tabBarShowing(state) {
  let node = state;
  while (node && node.routes) {
    const route = node.routes[node.index ?? node.routes.length - 1];
    if (TAB_NAVIGATORS.has(route.name)) return true;
    node = route.state;
  }
  return false;
}

export function updateEdgeColors(state) {
  if (Platform.OS !== 'web' || typeof document === 'undefined' || !state) return;
  document.documentElement.style.setProperty(
    '--edge-bottom',
    tabBarShowing(state) ? colors.surface : colors.bg
  );
}
