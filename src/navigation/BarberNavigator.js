import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { useTabScreenOptions } from './tabBar';
import { createAppStack, stackScreenOptions, modalScreenOptions } from './stack';
import BarberDashboardScreen from '../screens/barber/BarberDashboardScreen';
import BarberBookingsScreen from '../screens/barber/BarberBookingsScreen';
import BarberAnalyticsScreen from '../screens/barber/BarberAnalyticsScreen';
import BarberProfileScreen from '../screens/barber/BarberProfileScreen';
import BarberSalonEditScreen from '../screens/barber/BarberSalonEditScreen';
import BarberPremiumScreen from '../screens/barber/BarberPremiumScreen';
import BarberCRMScreen from '../screens/barber/BarberCRMScreen';
import BarberCustomerScreen from '../screens/barber/BarberCustomerScreen';
import BarberDealsScreen from '../screens/barber/BarberDealsScreen';
import BarberSettingsScreen from '../screens/barber/BarberSettingsScreen';
import BarberAIMarketingScreen from '../screens/barber/BarberAIMarketingScreen';
import BarberTaxScreen from '../screens/barber/BarberTaxScreen';
import BarberStaffScreen from '../screens/barber/BarberStaffScreen';
import BarberMiniSiteScreen from '../screens/barber/BarberMiniSiteScreen';
import BarberProductsScreen from '../screens/barber/BarberProductsScreen';
import LocationPickerScreen from '../screens/LocationPickerScreen';
import { colors } from '../theme/colors';

const Tab = createBottomTabNavigator();
const Stack = createAppStack();

const ICONS = {
  Dashboard: 'speedometer',
  Bookings: 'calendar',
  Insights: 'stats-chart',
  Grow: 'rocket',
  Profile: 'person',
};

function BarberTabs() {
  const screenOptions = useTabScreenOptions(ICONS);
  return (
    <Tab.Navigator screenOptions={screenOptions}>
      <Tab.Screen name="Dashboard" component={BarberDashboardScreen} />
      <Tab.Screen name="Bookings" component={BarberBookingsScreen} />
      <Tab.Screen name="Insights" component={BarberAnalyticsScreen} />
      <Tab.Screen name="Grow" component={BarberPremiumScreen} />
      <Tab.Screen name="Profile" component={BarberProfileScreen} />
    </Tab.Navigator>
  );
}

export default function BarberNavigator() {
  return (
    <Stack.Navigator screenOptions={stackScreenOptions}>
      <Stack.Screen name="BarberTabs" component={BarberTabs} />
      <Stack.Screen name="BarberSalonEdit" component={BarberSalonEditScreen} />
      <Stack.Screen name="BarberPremium" component={BarberPremiumScreen} />
      <Stack.Screen name="BarberCRM" component={BarberCRMScreen} />
      <Stack.Screen name="BarberCustomer" component={BarberCustomerScreen} />
      <Stack.Screen name="BarberDeals" component={BarberDealsScreen} />
      <Stack.Screen name="BarberSettings" component={BarberSettingsScreen} />
      <Stack.Screen name="BarberAIMarketing" component={BarberAIMarketingScreen} />
      <Stack.Screen name="BarberTax" component={BarberTaxScreen} />
      <Stack.Screen name="BarberStaff" component={BarberStaffScreen} />
      <Stack.Screen name="BarberMiniSite" component={BarberMiniSiteScreen} />
      <Stack.Screen name="BarberProducts" component={BarberProductsScreen} />
      <Stack.Screen
        name="LocationPicker"
        component={LocationPickerScreen}
        options={modalScreenOptions}
      />
    </Stack.Navigator>
  );
}
