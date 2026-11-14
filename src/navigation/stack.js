// One stack navigator for every platform.
//
// iOS/Android keep the native stack (real platform animations). On the web the
// native stack has no animations at all, so there we use the JS stack with
// iOS-style transitions: screens slide in from the right (with swipe-back),
// modals slide up from the bottom.
import { Platform } from 'react-native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createStackNavigator, TransitionPresets } from '@react-navigation/stack';
import { colors } from '../theme/colors';

const IS_WEB = Platform.OS === 'web';

export const createAppStack = IS_WEB ? createStackNavigator : createNativeStackNavigator;

// Default options for every stack screen.
export const stackScreenOptions = IS_WEB
  ? {
      headerShown: false,
      ...TransitionPresets.SlideFromRightIOS,
      gestureEnabled: true,
      gestureResponseDistance: 40,
      cardStyle: { backgroundColor: colors.bg },
      cardOverlayEnabled: true,
    }
  : { headerShown: false, animation: 'default' };

// Options for screens shown as a bottom sheet / modal.
export const modalScreenOptions = IS_WEB
  ? {
      presentation: 'modal',
      ...TransitionPresets.ModalSlideFromBottomIOS,
      gestureEnabled: true,
      cardStyle: { backgroundColor: colors.bg },
    }
  : { presentation: 'modal', animation: 'slide_from_bottom' };
