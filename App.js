import './src/lib/webAlert';
import React from 'react';
import { View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { NavigationContainer, createNavigationContainerRef } from '@react-navigation/native';
import RootNavigator from './src/navigation/RootNavigator';
import { linking } from './src/navigation/linking';
import { updateEdgeColors } from './src/lib/edgeColors';
import ErrorBoundary from './src/components/ErrorBoundary';
import OfflineBanner from './src/components/OfflineBanner';
import AlertHost from './src/components/AlertHost';
import { AuthProvider } from './src/state/AuthContext';
import { LocationProvider } from './src/state/LocationContext';
import { LoyaltyProvider } from './src/state/LoyaltyContext';
import { CartProvider } from './src/state/CartContext';
import { FavouritesProvider } from './src/state/FavouritesContext';
import { BookingsProvider } from './src/state/BookingsContext';
import { navTheme, colors } from './src/theme/colors';

// Keep the launch screen up until we know whether someone is signed in
// (RootNavigator hides it), so the app never flashes an empty screen.
SplashScreen.preventAutoHideAsync().catch(() => {});

const navRef = createNavigationContainerRef();

export default function App() {
  return (
    <SafeAreaProvider style={{ backgroundColor: colors.bg }}>
      <ErrorBoundary>
      <AuthProvider>
        <LocationProvider>
          <LoyaltyProvider>
            <CartProvider>
              <FavouritesProvider>
                <BookingsProvider>
                  <NavigationContainer
                    theme={navTheme}
                    linking={linking}
                    onReady={() => updateEdgeColors(navRef.getRootState())}
                    onStateChange={updateEdgeColors}
                    ref={navRef}
                    documentTitle={{ formatter: () => 'Salony' }}
                  >
                    <StatusBar style="light" />
                    <View style={{ flex: 1 }}>
                      <RootNavigator />
                      <OfflineBanner />
                      <AlertHost />
                    </View>
                  </NavigationContainer>
                </BookingsProvider>
              </FavouritesProvider>
            </CartProvider>
          </LoyaltyProvider>
        </LocationProvider>
      </AuthProvider>
      </ErrorBoundary>
    </SafeAreaProvider>
  );
}
