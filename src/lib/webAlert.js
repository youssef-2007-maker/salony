// On web, react-native-web's Alert.alert is a no-op. Browser alert()/confirm()
// would work, but they look like a website ("salony…workers.dev says") and
// block the page. Instead, Alert.alert on the web feeds <AlertHost/>, which
// draws a native-style dialog inside the app. iOS/Android keep the real
// system alerts, so every screen's Alert.alert(...) call works everywhere.
import { Alert, Platform } from 'react-native';

const listeners = new Set();
const queue = [];

export function subscribeAlerts(fn) {
  listeners.add(fn);
  fn(queue[0] || null);
  return () => listeners.delete(fn);
}

function emit() {
  listeners.forEach((fn) => fn(queue[0] || null));
}

export function dismissAlert(button) {
  queue.shift();
  emit();
  // Run the action after the dialog is gone (it may open another one).
  if (button?.onPress) setTimeout(() => button.onPress(), 0);
}

if (Platform.OS === 'web' && typeof window !== 'undefined') {
  Alert.alert = (title, message, buttons, options) => {
    const list = Array.isArray(buttons) && buttons.length ? buttons : [{ text: 'OK' }];
    queue.push({
      title: title || '',
      message: message || '',
      buttons: list.map((b) => ({ text: b.text || 'OK', style: b.style, onPress: b.onPress })),
      cancelable: options?.cancelable ?? list.some((b) => b.style === 'cancel'),
    });
    // No host mounted yet (very early errors): fall back to the browser.
    if (!listeners.size) {
      const a = queue.shift();
      window.alert([a.title, a.message].filter(Boolean).join('\n\n'));
      return;
    }
    emit();
  };
}
