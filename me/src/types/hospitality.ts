import type { Timestamp } from 'firebase/firestore';

export type Language = 'fr' | 'en' | 'ar';

export type ThemePreset = 'dark-premium' | 'premium-minimal' | 'organic-cafe' | 'brutalist';

export type MenuCategory = string;

export type BuilderType = 'none' | 'salad' | 'pasta';

export type StationQueue = 'kitchen' | 'bar';

export type ServiceMode = 'dine_in' | 'takeaway' | 'delivery';

export type DietaryTag = 'vegetarian' | 'vegan' | 'gluten_free';

export type AllergenKey = 'dairy' | 'eggs' | 'nuts' | 'gluten' | 'fish';

export type OrderStatus =
  | 'pending'
  | 'new'
  | 'accepted'
  | 'preparing'
  | 'ready'
  | 'served'
  | 'paid'
  | 'completed'
  | 'cancelled';

export type ReservationStatus =
  | 'pending'
  | 'confirmed'
  | 'seated'
  | 'completed'
  | 'cancelled';

export type SeatingZone = 'terrace' | 'interior' | 'lounge';

export type ServiceRequestType = 'waiter' | 'bill' | 'assistance' | 'cleaning';

export type ServiceRequestStatus = 'open' | 'acknowledged' | 'resolved';

export type LoyaltyTier = 'classic' | 'bronze' | 'silver' | 'gold' | 'elite';

export type AppView =
  | 'home'
  | 'group'
  | 'rewards'
  | 'reserve'
  | 'track'
  | 'account'
  | 'admin';

export interface ProductMeta {
  calories: number;
  pointsCost: number;
  weeklyOrders: number;
  station: StationQueue;
  dietary: DietaryTag[];
  allergens: AllergenKey[];
  badge?: 'popular' | 'new';
  complementaryIds?: string[];
  nameAr?: string;
  descriptionAr?: string;
}

export interface MenuItem {
  id: string;
  nameFr: string;
  nameEn: string;
  descriptionFr: string;
  descriptionEn: string;
  category: MenuCategory;
  priceTnd: number;
  imageKey: string;
  isSignature: boolean;
  isCustomizable: boolean;
  builderType: BuilderType;
  prepMinutes: number;
  available: boolean;
  sortOrder: number;
  updatedAt?: Timestamp;
}

export interface CartItem {
  cartKey: string;
  menuItemId: string;
  nameFr: string;
  nameEn: string;
  unitPriceTnd: number;
  quantity: number;
  imageKey: string;
  customizationSummary?: string;
  optionIds?: string[];
  allergens?: AllergenKey[];
  calories?: number;
}

export interface OrderLineItem {
  menuItemId: string;
  name: string;
  unitPriceTnd: number;
  quantity: number;
  customizationSummary: string;
  optionIds?: string[];
}

export interface OrderRecord {
  id: string;
  orderCode: string;
  ownerId: string;
  customerName: string;
  customerPhone: string;
  serviceMode: ServiceMode;
  tableNumber: string;
  deliveryAddress: string;
  notes: string;
  items: OrderLineItem[];
  subtotalTnd: number;
  deliveryFeeTnd: number;
  totalTnd: number;
  status: OrderStatus;
  estimatedMinutes: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface OrderTrackingRecord {
  orderId: string;
  orderCode: string;
  ownerId: string;
  serviceMode: ServiceMode;
  status: OrderStatus;
  estimatedMinutes: number;
  itemCount: number;
  totalTnd: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface ReservationRecord {
  id: string;
  ownerId: string;
  guestName: string;
  guestPhone: string;
  partySize: number;
  date: string;
  timeSlot: string;
  seatingZone: SeatingZone;
  notes: string;
  status: ReservationStatus;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface GroupSessionItem {
  itemId: string;
  menuItemId: string;
  memberId: string;
  memberName: string;
  name: string;
  unitPriceTnd: number;
  quantity: number;
  customizationSummary: string;
}

export interface GroupSessionRecord {
  code: string;
  tableNumber: string;
  hostId: string;
  hostName: string;
  status: 'open' | 'submitted' | 'closed';
  items: GroupSessionItem[];
  totalTnd: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface ServiceRequestRecord {
  id: string;
  ownerId: string;
  tableNumber: string;
  requestType: ServiceRequestType;
  note: string;
  status: ServiceRequestStatus;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface LoyaltyAccountRecord {
  ownerId: string;
  points: number;
  lifetimePoints: number;
  tier: LoyaltyTier;
  referralCode: string;
  updatedAt?: Timestamp;
}

export interface SiteConfigRecord {
  brandName: string;
  themePreset: ThemePreset;
  doublePointsActive: boolean;
  wifiName: string;
  wifiPassword: string;
  modules: {
    delivery: boolean;
    takeaway: boolean;
    tableReservation: boolean;
    groupOrder: boolean;
    loyalty: boolean;
    productBuilder: boolean;
    callWaiter: boolean;
  };
  updatedAt?: Timestamp;
}

export interface NutritionInfo {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
}

export interface BuilderOption {
  id: string;
  labelFr: string;
  labelEn: string;
  labelAr: string;
  extraTnd: number;
  nutrition: NutritionInfo;
  allergens: AllergenKey[];
}

export interface BuilderStep {
  id: string;
  titleFr: string;
  titleEn: string;
  titleAr: string;
  maxSelect: number;
  required: boolean;
  options: BuilderOption[];
}
