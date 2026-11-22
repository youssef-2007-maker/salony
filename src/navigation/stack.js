// One stack navigator for every platform.
//
// iOS/Android use the native stack (real platform transitions). On the web the
// native stack has no animations, so there we use the JS stack with the same
// directional motion a native app has:
//   - push:  the new screen slides in from the right, the old one shifts left
//   - back:  the reverse (previous screen slides back in from the left)
//   - modal: slides up from the bottom like an iOS sheet, and back down to close
// Transforms only (GPU-friendly), no fades. Swipe-from-left-edge goes back.
// When the user asks the OS for reduced motion, screens switch instantly.
import { Platform } from 'react-native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createStackNavigator, TransitionPresets } from '@react-navigation/stack';
import { colors } from '../theme/colors';

const IS_WEB = Platform.OS === 'web';

const prefersReducedMotion = (() => {
  if (!IS_WEB || typeof window === 'undefined' || !window.matchMedia) return false;
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
})();

export const createAppStack = IS_WEB ? createStackNavigator : createNativeStackNavigator;

// iOS-like timing: quick enough to never feel like it is in the way.
const pushSpec = {
  animation: 'timing',
  config: { duration: 280, easing: (t) => 1 - Math.pow(1 - t, 3) },
};
const popSpec = {
  animation: 'timing',
  config: { duration: 240, easing: (t) => 1 - Math.pow(1 - t, 3) },
};

// Default options for every stack screen.
export const stackScreenOptions = IS_WEB
  ? {
      headerShown: false,
      ...TransitionPresets.SlideFromRightIOS,
      transitionSpec: { open: pushSpec, close: popSpec },
      animationEnabled: !prefersReducedMotion,
      gestureEnabled: true,
      gestureResponseDistance: 32,
      cardStyle: { backgroundColor: colors.bg },
      // A light dim on the screen underneath, like iOS — not a fade of content.
      cardOverlayEnabled: true,
      detachPreviousScreen: false,
    }
  : {
      headerShown: false,
      // Same directional slide on both platforms (Android's default is a fade).
      animation: 'slide_from_right',
      animationDuration: 280,
    };

// Options for screens shown as a bottom sheet / modal.
export const modalScreenOptions = IS_WEB
  ? {
      presentation: 'modal',
      ...TransitionPresets.ModalSlideFromBottomIOS,
      transitionSpec: { open: pushSpec, close: popSpec },
      animationEnabled: !prefersReducedMotion,
      gestureEnabled: true,
      gestureDirection: 'vertical',
      cardStyle: { backgroundColor: colors.bg },
    }
  : { presentation: 'modal', animation: 'slide_from_bottom' };
