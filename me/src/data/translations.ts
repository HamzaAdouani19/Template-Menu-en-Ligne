import type {
  AllergenKey,
  DietaryTag,
  Language,
  MenuCategory,
  OrderStatus,
  ReservationStatus,
  SeatingZone,
  ServiceMode,
  ServiceRequestType,
} from '../types/hospitality';
import { BUSINESS } from './business';

export const CATEGORY_LABELS: Record<Language, Record<'all' | MenuCategory, string>> = {
  fr: {
    all: 'Tout',
    signatures: 'Signatures',
    bowls: 'À composer',
    crepes: 'Crêpes',
    breakfast: 'Petit-déj',
    coffee: 'Café',
    drinks: 'Boissons',
    desserts: 'Desserts',
  },
  en: {
    all: 'All',
    signatures: 'Signatures',
    bowls: 'Build a Bowl',
    crepes: 'Crêpes',
    breakfast: 'Breakfast',
    coffee: 'Coffee',
    drinks: 'Drinks',
    desserts: 'Desserts',
  },
  ar: {
    all: 'الكل',
    signatures: 'الأكثر طلباً',
    bowls: 'ركّب طبقك',
    crepes: 'كريب',
    breakfast: 'الفطور',
    coffee: 'القهوة',
    drinks: 'المشروبات',
    desserts: 'الحلويات',
  },
};

export const DIETARY_LABELS: Record<Language, Record<DietaryTag, string>> = {
  fr: { vegetarian: 'Végétarien', vegan: 'Vegan', gluten_free: 'Sans gluten' },
  en: { vegetarian: 'Vegetarian', vegan: 'Vegan', gluten_free: 'Gluten-free' },
  ar: { vegetarian: 'نباتي', vegan: 'نباتي صرف', gluten_free: 'خالٍ من الغلوتين' },
};

export const ALLERGEN_LABELS: Record<Language, Record<AllergenKey, string>> = {
  fr: { dairy: 'Lait', eggs: 'Œufs', nuts: 'Fruits à coque', gluten: 'Gluten', fish: 'Poisson' },
  en: { dairy: 'Dairy', eggs: 'Eggs', nuts: 'Nuts', gluten: 'Gluten', fish: 'Fish' },
  ar: { dairy: 'حليب', eggs: 'بيض', nuts: 'مكسرات', gluten: 'غلوتين', fish: 'سمك' },
};

export const SERVICE_MODE_LABELS: Record<Language, Record<ServiceMode, { title: string; subtitle: string }>> = {
  fr: {
    dine_in: { title: 'Sur place', subtitle: 'Service à table · QR Code' },
    takeaway: { title: 'À emporter', subtitle: 'Prêt en 10 à 15 min' },
    delivery: { title: 'Livraison', subtitle: `Livraison · ${BUSINESS.deliveryFee} ${BUSINESS.currency}` },
  },
  en: {
    dine_in: { title: 'Dine-in', subtitle: 'Table service · QR Code' },
    takeaway: { title: 'Takeaway', subtitle: 'Ready in 10–15 min' },
    delivery: { title: 'Delivery', subtitle: `Delivery · ${BUSINESS.deliveryFee} ${BUSINESS.currency}` },
  },
  ar: {
    dine_in: { title: 'في المكان', subtitle: 'خدمة الطاولة · QR' },
    takeaway: { title: 'سفري', subtitle: 'جاهز خلال 10-15 دقيقة' },
    delivery: { title: 'توصيل', subtitle: `توصيل · ${BUSINESS.deliveryFee} ${BUSINESS.currency}` },
  },
};

export const ORDER_STATUS_LABELS: Record<Language, Record<OrderStatus, string>> = {
  fr: {
    pending: 'Nouvelle',
    new: 'Nouvelle',
    accepted: 'Acceptée',
    preparing: 'En préparation',
    ready: 'Prête',
    served: 'Servie',
    paid: 'Payée',
    completed: 'Terminée',
    cancelled: 'Annulée',
  },
  en: {
    pending: 'New',
    new: 'New',
    accepted: 'Accepted',
    preparing: 'Preparing',
    ready: 'Ready',
    served: 'Served',
    paid: 'Paid',
    completed: 'Completed',
    cancelled: 'Cancelled',
  },
  ar: {
    pending: 'جديد',
    new: 'جديد',
    accepted: 'مقبول',
    preparing: 'قيد التحضير',
    ready: 'جاهز',
    served: 'تم التقديم',
    paid: 'مدفوع',
    completed: 'مكتمل',
    cancelled: 'ملغى',
  },
};

export const RESERVATION_STATUS_LABELS: Record<Language, Record<ReservationStatus, string>> = {
  fr: {
    pending: 'En attente',
    confirmed: 'Confirmée',
    seated: 'Installée',
    completed: 'Terminée',
    cancelled: 'Annulée',
  },
  en: {
    pending: 'Pending',
    confirmed: 'Confirmed',
    seated: 'Seated',
    completed: 'Completed',
    cancelled: 'Cancelled',
  },
  ar: {
    pending: 'قيد الانتظار',
    confirmed: 'مؤكد',
    seated: 'تم الجلوس',
    completed: 'مكتمل',
    cancelled: 'ملغى',
  },
};

export const SEATING_LABELS: Record<Language, Record<SeatingZone, string>> = {
  fr: { terrace: 'Terrasse Corniche', interior: 'Salle intérieure', lounge: 'Salon lounge' },
  en: { terrace: 'Corniche Terrace', interior: 'Main Dining Room', lounge: 'Lounge Corner' },
  ar: { terrace: 'شرفة الكورنيش', interior: 'القاعة الداخلية', lounge: 'اللاونج' },
};

export const SERVICE_REQUEST_LABELS: Record<Language, Record<ServiceRequestType, string>> = {
  fr: {
    waiter: 'Appeler un serveur',
    bill: 'Demander l’addition',
    assistance: 'Besoin d’assistance',
    cleaning: 'Nettoyer la table',
  },
  en: {
    waiter: 'Call waiter',
    bill: 'Request the bill',
    assistance: 'Request assistance',
    cleaning: 'Clean table',
  },
  ar: {
    waiter: 'نداء النادل',
    bill: 'طلب الفاتورة',
    assistance: 'طلب مساعدة',
    cleaning: 'تنظيف الطاولة',
  },
};

export function formatTnd(amount: number): string {
  return `${amount.toFixed(2)} ${BUSINESS.currency}`;
}
