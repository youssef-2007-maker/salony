import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { useTabScreenOptions } from './tabBar';
import HomeScreen from '../screens/HomeScreen';
import MarketplaceScreen from '../screens/MarketplaceScreen';
import BookingsScreen from '../screens/BookingsScreen';
import RewardsScreen from '../screens/RewardsScreen';
import ProfileScreen from '../screens/ProfileScreen';

const Tab = createBottomTabNavigator();

const ICONS = {
  Home: 'home',
  Shop: 'bag',
  Bookings: 'calendar',
  Rewards: 'star',
  Profile: 'person',
};

export default function TabNavigator() {
  const screenOptions = useTabScreenOptions(ICONS);
  return (
    <Tab.Navigator screenOptions={screenOptions}>
      <Tab.Screen name="Home" component={HomeScreen} />
      <Tab.Screen name="Shop" component={MarketplaceScreen} />
      <Tab.Screen name="Bookings" component={BookingsScreen} />
      <Tab.Screen name="Rewards" component={RewardsScreen} />
      <Tab.Screen name="Profile" component={ProfileScreen} />
    </Tab.Navigator>
  );
}
