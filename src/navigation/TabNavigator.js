import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { withTabTransition } from './tabTransition';
import { Ionicons } from '@expo/vector-icons';
import HomeScreen from '../screens/HomeScreen';
import MarketplaceScreen from '../screens/MarketplaceScreen';
import BookingsScreen from '../screens/BookingsScreen';
import RewardsScreen from '../screens/RewardsScreen';
import ProfileScreen from '../screens/ProfileScreen';
import { colors } from '../theme/colors';

const Tab = createBottomTabNavigator();

const HomeScreenTab = withTabTransition(HomeScreen);
const MarketplaceScreenTab = withTabTransition(MarketplaceScreen);
const BookingsScreenTab = withTabTransition(BookingsScreen);
const RewardsScreenTab = withTabTransition(RewardsScreen);
const ProfileScreenTab = withTabTransition(ProfileScreen);

const ICONS = {
  Home: 'home',
  Shop: 'bag',
  Bookings: 'calendar',
  Rewards: 'star',
  Profile: 'person',
};

export default function TabNavigator() {
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopWidth: 1,
          borderTopColor: colors.border,
          height: 64,
          paddingTop: 6,
          paddingBottom: 8,
        },
        tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
        tabBarIcon: ({ color, size, focused }) => (
          <Ionicons
            name={focused ? ICONS[route.name] : `${ICONS[route.name]}-outline`}
            color={color}
            size={size}
          />
        ),
      })}
    >
      <Tab.Screen name="Home" component={HomeScreenTab} />
      <Tab.Screen name="Shop" component={MarketplaceScreenTab} />
      <Tab.Screen name="Bookings" component={BookingsScreenTab} />
      <Tab.Screen name="Rewards" component={RewardsScreenTab} />
      <Tab.Screen name="Profile" component={ProfileScreenTab} />
    </Tab.Navigator>
  );
}
