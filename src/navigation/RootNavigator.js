import React, { useEffect, useState } from 'react';
import { View, Text, Image, Platform } from 'react-native';
import * as SplashScreen from 'expo-splash-screen';
import { createAppStack, stackScreenOptions, modalScreenOptions } from './stack';
import TabNavigator from './TabNavigator';
import AuthNavigator from './AuthNavigator';
import BarberNavigator from './BarberNavigator';
import SalonDetailScreen from '../screens/SalonDetailScreen';
import BookingScreen from '../screens/BookingScreen';
import BookingConfirmationScreen from '../screens/BookingConfirmationScreen';
import CategoryScreen from '../screens/CategoryScreen';
import SearchScreen from '../screens/SearchScreen';
import LocationPickerScreen from '../screens/LocationPickerScreen';
import EditProfileScreen from '../screens/EditProfileScreen';
import FavouritesScreen from '../screens/FavouritesScreen';
import MessagesScreen from '../screens/MessagesScreen';
import ReferralScreen from '../screens/ReferralScreen';
import PlusSubscriptionScreen from '../screens/PlusSubscriptionScreen';
import ProductScreen from '../screens/ProductScreen';
import CartScreen from '../screens/CartScreen';
import ReviewScreen from '../screens/ReviewScreen';
import PaymentSheet from '../screens/PaymentSheet';
import { useAuth } from '../state/AuthContext';

const Stack = createAppStack();

const LOGO_MARK = require('../../assets/brand/logo-mark-white.png');

// Remove the launch screen (web: the #boot element in index.html; native: the
// OS splash) as soon as React has drawn something. While the session is still
// being checked, <Loading/> below looks identical, so there is no flash.
function useHideLaunchScreen() {
  useEffect(() => {
    SplashScreen.hideAsync().catch(() => {});
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      // Wait one frame so the first screen is painted underneath first.
      requestAnimationFrame(() => document.getElementById('boot')?.remove());
    }
  }, []);
}

// Same look as the launch screen, in case checking the session takes a moment.
function Loading() {
  const [showHint, setShowHint] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setShowHint(true), 4000);
    return () => clearTimeout(t);
  }, []);
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#651331', padding: 24 }}>
      <Image source={LOGO_MARK} style={{ width: 55, height: 84 }} resizeMode="contain" accessibilityLabel="Salony" />
      {showHint && (
        <Text style={{ color: 'rgba(255,255,255,0.75)', position: 'absolute', bottom: 64, textAlign: 'center', lineHeight: 20 }}>
          Taking a while… check your connection.
        </Text>
      )}
    </View>
  );
}

export default function RootNavigator() {
  const { user, loading, role } = useAuth();
  // Hide the launch screen right away if the session check is slow: our own
  // Loading screen looks identical and can show the "check your connection" hint.
  useHideLaunchScreen();

  if (loading) {
    return <Loading />;
  }

  if (!user) return <AuthNavigator />;
  if (role === 'barber') return <BarberNavigator />;

  return (
    <Stack.Navigator screenOptions={stackScreenOptions}>
      <Stack.Screen name="Tabs" component={TabNavigator} />
      <Stack.Screen name="Search" component={SearchScreen} />
      <Stack.Screen name="Category" component={CategoryScreen} />
      <Stack.Screen name="SalonDetail" component={SalonDetailScreen} />
      <Stack.Screen name="Booking" component={BookingScreen} />
      <Stack.Screen name="EditProfile" component={EditProfileScreen} />
      <Stack.Screen name="Favourites" component={FavouritesScreen} />
      <Stack.Screen name="Messages" component={MessagesScreen} />
      <Stack.Screen name="Referral" component={ReferralScreen} />
      <Stack.Screen name="Plus" component={PlusSubscriptionScreen} />
      <Stack.Screen name="Product" component={ProductScreen} />
      <Stack.Screen name="Cart" component={CartScreen} />
      <Stack.Screen
        name="LocationPicker"
        component={LocationPickerScreen}
        options={modalScreenOptions}
      />
      <Stack.Screen
        name="Payment"
        component={PaymentSheet}
        options={modalScreenOptions}
      />
      <Stack.Screen
        name="Review"
        component={ReviewScreen}
        options={modalScreenOptions}
      />
      <Stack.Screen
        name="BookingConfirmation"
        component={BookingConfirmationScreen}
        options={modalScreenOptions}
      />
    </Stack.Navigator>
  );
}
