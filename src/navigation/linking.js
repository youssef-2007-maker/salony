// URL ↔ screen mapping.
//
// Web/PWA: every screen gets its own URL and pushes a browser history entry.
// That is what makes Android's system back gesture (and the browser back
// button) go back one screen inside the installed app instead of closing it.
//
// Native (later, App Store / Play): the same config handles deep links such as
// salony://salon/123 and, once the domain is verified, https links too.
import { getStateFromPath as defaultGetState, getPathFromState as defaultGetPath } from '@react-navigation/native';

// Public web origins that should open in the app once it is on the stores.
export const WEB_ORIGINS = [
  'https://salony.pages.dev',
  'https://salony.youssefhamad086.workers.dev', // older address, still live
];

// Screens that only make sense mid-flow (they receive callbacks or one-off
// results). They get a URL for history, but are never restored from a URL:
// reopening a payment sheet without its booking would be wrong.
const TRANSIENT = new Set(['Payment', 'BookingConfirmation', 'Review']);

const config = {
  screens: {
    // Signed out
    SignIn: 'signin',
    SignUp: 'signup',

    // Customer
    Tabs: {
      screens: {
        Home: '',
        Shop: 'shop',
        Bookings: 'bookings',
        Rewards: 'rewards',
        Profile: 'profile',
      },
    },
    Search: 'search',
    Category: 'category/:categoryId',
    SalonDetail: 'salon/:salonId',
    Booking: 'book/:salonId',
    EditProfile: 'profile/edit',
    Favourites: 'favourites',
    Messages: 'messages',
    Referral: 'refer',
    Plus: 'plus',
    Product: 'shop/product/:productId',
    Cart: 'cart',
    LocationPicker: 'location',
    Payment: 'checkout/pay',
    Review: 'review',
    BookingConfirmation: 'booked',

    // Barber
    BarberTabs: {
      path: 'studio',
      screens: {
        Dashboard: '',
        Bookings: 'bookings',
        Insights: 'insights',
        Grow: 'grow',
        Profile: 'profile',
      },
    },
    BarberSalonEdit: 'studio/salon',
    BarberPremium: 'studio/premium',
    BarberCRM: 'studio/customers',
    BarberCustomer: 'studio/customers/:customerId',
    BarberDeals: 'studio/deals',
    BarberSettings: 'studio/settings',
    BarberAIMarketing: 'studio/marketing',
    BarberTax: 'studio/tax',
    BarberStaff: 'studio/staff',
    BarberMiniSite: 'studio/site',
    BarberProducts: 'studio/products',
  },
};

// Keep only plain values in URLs (never functions or objects).
function plainParams(params) {
  if (!params) return params;
  const out = {};
  Object.entries(params).forEach(([k, v]) => {
    if (k === 'screen' || k === 'params' || k === 'state') return;
    if (['string', 'number', 'boolean'].includes(typeof v)) out[k] = v;
  });
  return out;
}

function cleanState(state) {
  if (!state) return state;
  return {
    ...state,
    routes: state.routes.map((r) => ({
      ...r,
      params: TRANSIENT.has(r.name) ? undefined : plainParams(r.params),
      state: r.state ? cleanState(r.state) : undefined,
    })),
  };
}

export const linking = {
  prefixes: ['salony://', ...WEB_ORIGINS],
  config,
  getPathFromState(state, options) {
    return defaultGetPath(cleanState(state), options);
  },
  getStateFromPath(path, options) {
    const state = defaultGetState(path, options);
    if (!state) return state;
    const routes = state.routes.filter((r) => !TRANSIENT.has(r.name));
    if (!routes.length) return undefined;
    // Opening a deep screen directly (refresh, shared link): put its tab home
    // underneath so "back" lands somewhere sensible, like a native app.
    const first = routes[0].name;
    if (!['Tabs', 'BarberTabs', 'SignIn', 'SignUp'].includes(first)) {
      routes.unshift({ name: first.startsWith('Barber') ? 'BarberTabs' : 'Tabs' });
    }
    return { ...state, routes, index: routes.length - 1 };
  },
};
