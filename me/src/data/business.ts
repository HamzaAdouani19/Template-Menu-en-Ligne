import type { ThemePreset } from '../types/hospitality';

export type BusinessType = 'cafe' | 'restaurant';

export interface BusinessConfig {
  preset: BusinessType;
  businessName: string;
  logo: string;
  colors: {
    accent: string;
    accentInk: string;
    background: string;
  };
  fonts: {
    display: string;
    body: string;
  };
  address: string;
  openingHours: string;
  phone: string;
  socialLinks: {
    maps: string;
    instagram: string;
    facebook: string;
  };
  wifi: {
    name: string;
    password: string;
  };
  currency: string;
  deliveryFee: number;
  freeDeliveryFrom: number;
  themePreset: ThemePreset;
  modules: {
    delivery: boolean;
    takeaway: boolean;
    tableReservation: boolean;
    groupOrder: boolean;
    loyalty: boolean;
    productBuilder: boolean;
    callWaiter: boolean;
  };
}

export const CAFE_PRESET: BusinessConfig = {
  preset: 'cafe',
  businessName: 'Atelier Café',
  logo: '',
  colors: { accent: '#5A7D4F', accentInk: '#FFFFFF', background: '#F6F6F0' },
  fonts: { display: 'Barlow Condensed', body: 'Plus Jakarta Sans' },
  address: '18 rue des Jardins',
  openingHours: 'Tous les jours · 08:00–22:00',
  phone: '',
  socialLinks: { maps: '', instagram: '', facebook: '' },
  wifi: { name: '', password: '' },
  currency: 'EUR',
  deliveryFee: 3.5,
  freeDeliveryFrom: 25,
  themePreset: 'organic-cafe',
  modules: {
    delivery: true,
    takeaway: true,
    tableReservation: true,
    groupOrder: true,
    loyalty: true,
    productBuilder: true,
    callWaiter: true,
  },
};

export const RESTAURANT_PRESET: BusinessConfig = {
  preset: 'restaurant',
  businessName: 'Maison Savora',
  logo: '',
  colors: { accent: '#B45A3C', accentInk: '#FFFFFF', background: '#FAF8F5' },
  fonts: { display: 'Barlow Condensed', body: 'Plus Jakarta Sans' },
  address: '6 place Centrale',
  openingHours: 'Mar–Dim · 12:00–23:00',
  phone: '',
  socialLinks: { maps: '', instagram: '', facebook: '' },
  wifi: { name: '', password: '' },
  currency: 'EUR',
  deliveryFee: 4,
  freeDeliveryFrom: 35,
  themePreset: 'premium-minimal',
  modules: {
    delivery: true,
    takeaway: true,
    tableReservation: true,
    groupOrder: false,
    loyalty: true,
    productBuilder: false,
    callWaiter: true,
  },
};

// Change this one export to select a demo preset, or edit CAFE_PRESET directly.
export const BUSINESS: BusinessConfig = CAFE_PRESET;
