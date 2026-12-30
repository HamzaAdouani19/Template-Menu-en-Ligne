import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { LOYALTY_TIERS, SEED_MENU_ITEMS } from '../data/seedCatalog';
import { db, handleFirestoreError, OperationType } from './firebase';
import { MAX_LINE_QTY, MAX_ORDER_LINES, type PriceCheck } from './orderPricing';
import type {
  CartItem,
  GroupSessionItem,
  GroupSessionRecord,
  LoyaltyAccountRecord,
  LoyaltyTier,
  MenuItem,
  OrderLineItem,
  OrderRecord,
  OrderStatus,
  OrderTrackingRecord,
  ReservationRecord,
  ReservationStatus,
  SeatingZone,
  ServiceMode,
  ServiceRequestRecord,
  ServiceRequestStatus,
  ServiceRequestType,
  SiteConfigRecord,
} from '../types/hospitality';

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function randomCode(len: number): string {
  const bytes = new Uint8Array(len);
  crypto.getRandomValues(bytes);
  let out = '';
  for (let i = 0; i < len; i += 1) {
    out += CODE_CHARS[bytes[i] % CODE_CHARS.length];
  }
  return out;
}

export function generateOrderCode(): string {
  return `ORD-${randomCode(6)}`;
}

export function generateGroupCode(): string {
  return randomCode(6);
}

function makeDocId(prefix: string): string {
  return `${prefix}-${randomCode(12)}`;
}

export function computeTier(lifetimePoints: number): LoyaltyTier {
  let result: LoyaltyTier = 'classic';
  for (const t of LOYALTY_TIERS) {
    if (lifetimePoints >= t.minPoints) result = t.tier;
  }
  return result;
}

export const DEFAULT_SITE_CONFIG: SiteConfigRecord = {
  brandName: 'Atelier Café',
  themePreset: 'organic-cafe',
  doublePointsActive: false,
  wifiName: '',
  wifiPassword: '',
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

// ---------------- Menu Catalog ----------------

export async function fetchMenuCatalog(): Promise<{ items: MenuItem[]; fromFirestore: boolean }> {
  const path = 'menuItems';
  try {
    const q = query(collection(db, path), orderBy('sortOrder', 'asc'), limit(100));
    const snap = await getDocs(q);
    if (snap.empty) {
      return { items: SEED_MENU_ITEMS, fromFirestore: false };
    }
    const items: MenuItem[] = snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<MenuItem, 'id'>),
    }));
    return { items, fromFirestore: true };
  } catch (error) {
    console.warn('Using default menu catalog:', error);
    return { items: SEED_MENU_ITEMS, fromFirestore: false };
  }
}

export async function seedMenuCatalog(): Promise<void> {
  const path = 'menuItems';
  try {
    const batch = writeBatch(db);
    for (const item of SEED_MENU_ITEMS) {
      batch.set(doc(db, path, item.id), {
        nameFr: item.nameFr.slice(0, 80),
        nameEn: item.nameEn.slice(0, 80),
        descriptionFr: item.descriptionFr.slice(0, 320),
        descriptionEn: item.descriptionEn.slice(0, 320),
        category: item.category,
        priceTnd: item.priceTnd,
        imageKey: item.imageKey.slice(0, 80),
        isSignature: item.isSignature,
        isCustomizable: item.isCustomizable,
        builderType: item.builderType,
        prepMinutes: item.prepMinutes,
        available: item.available,
        sortOrder: item.sortOrder,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function upsertMenuItem(
  item: Omit<MenuItem, 'id' | 'updatedAt'>,
  existingId?: string,
): Promise<string> {
  const id = existingId && /^[a-zA-Z0-9_-]+$/.test(existingId) ? existingId : makeDocId('item');
  const path = `menuItems/${id}`;
  try {
    await setDoc(doc(db, 'menuItems', id), {
      nameFr: item.nameFr.trim().slice(0, 80),
      nameEn: item.nameEn.trim().slice(0, 80),
      descriptionFr: item.descriptionFr.trim().slice(0, 320),
      descriptionEn: item.descriptionEn.trim().slice(0, 320),
      category: item.category,
      priceTnd: Math.max(0, Math.min(500, Number(item.priceTnd))),
      imageKey: item.imageKey.slice(0, 80),
      isSignature: Boolean(item.isSignature),
      isCustomizable: Boolean(item.isCustomizable),
      builderType: item.builderType,
      prepMinutes: Math.max(1, Math.min(120, Math.round(Number(item.prepMinutes)))),
      available: Boolean(item.available),
      sortOrder: Math.max(0, Math.min(10000, Math.round(Number(item.sortOrder)))),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function removeMenuItem(itemId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'menuItems', itemId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `menuItems/${itemId}`);
  }
}

// ---------------- Orders & Tracking ----------------

export interface CreateOrderInput {
  ownerId: string;
  customerName: string;
  customerPhone: string;
  serviceMode: ServiceMode;
  tableNumber: string;
  deliveryAddress: string;
  notes: string;
  cart: CartItem[];
  subtotalTnd: number;
  deliveryFeeTnd: number;
  totalTnd: number;
}

export async function createOrder(input: CreateOrderInput): Promise<{ orderId: string; orderCode: string }> {
  const orderId = makeDocId('ord');
  const orderCode = generateOrderCode();
  const path = `orders/${orderId}`;

  // On refuse au lieu de tronquer : sinon le total ne correspond plus aux lignes envoyées.
  if (input.cart.length > MAX_ORDER_LINES || input.cart.some((c) => c.quantity > MAX_LINE_QTY)) {
    throw new Error('ORDER_TOO_LARGE');
  }
  const items: OrderLineItem[] = input.cart.map((c) => ({
    ...(c.optionIds ? { optionIds: c.optionIds } : {}),
    menuItemId: c.menuItemId.slice(0, 80),
    name: c.nameFr.slice(0, 80),
    unitPriceTnd: Number(c.unitPriceTnd.toFixed(3)),
    quantity: Math.max(1, Math.round(c.quantity)),
    customizationSummary: (c.customizationSummary ?? '').slice(0, 200),
  }));

  const itemCount = items.reduce((sum, item) => sum + item.quantity, 0);
  const estimatedMinutes = input.serviceMode === 'delivery' ? 35 : input.serviceMode === 'takeaway' ? 15 : 18;

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'orders', orderId), {
      orderCode,
      ownerId: input.ownerId,
      customerName: input.customerName.trim().slice(0, 80),
      customerPhone: input.customerPhone.trim().slice(0, 24),
      serviceMode: input.serviceMode,
      tableNumber: input.tableNumber.trim().slice(0, 20),
      deliveryAddress: input.deliveryAddress.trim().slice(0, 240),
      notes: input.notes.trim().slice(0, 300),
      items,
      subtotalTnd: Number(input.subtotalTnd.toFixed(3)),
      deliveryFeeTnd: Number(input.deliveryFeeTnd.toFixed(3)),
      totalTnd: Number(input.totalTnd.toFixed(3)),
      status: 'new' as OrderStatus,
      estimatedMinutes,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(doc(db, 'orderTracking', orderCode), {
      orderId,
      orderCode,
      ownerId: input.ownerId,
      serviceMode: input.serviceMode,
      status: 'new' as OrderStatus,
      estimatedMinutes,
      itemCount: Math.max(1, Math.min(100, itemCount)),
      totalTnd: Number(input.totalTnd.toFixed(3)),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
    return { orderId, orderCode };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function lookupOrderTracking(code: string): Promise<OrderTrackingRecord | null> {
  const normalized = code.trim().toUpperCase();
  if (!/^ORD-[A-Z0-9]{6}$/.test(normalized)) return null;
  try {
    const snap = await getDoc(doc(db, 'orderTracking', normalized));
    if (!snap.exists()) return null;
    return snap.data() as OrderTrackingRecord;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `orderTracking/${normalized}`);
  }
}

export async function fetchUserOrders(ownerId: string): Promise<OrderRecord[]> {
  try {
    const q = query(
      collection(db, 'orders'),
      where('ownerId', '==', ownerId),
      orderBy('createdAt', 'desc'),
      limit(30),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<OrderRecord, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'orders');
  }
}

export function subscribeAllOrdersAdmin(
  onData: (orders: OrderRecord[]) => void,
): Unsubscribe {
  const q = query(collection(db, 'orders'), orderBy('createdAt', 'desc'), limit(60));
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<OrderRecord, 'id'>) })));
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'orders');
    },
  );
}

export async function updateOrderStatusAdmin(
  order: OrderRecord,
  status: OrderStatus,
  estimatedMinutes: number,
  doublePointsActive: boolean,
  price: PriceCheck,
): Promise<void> {
  const path = `orders/${order.id}`;
  try {
    const batch = writeBatch(db);
    const clampedMins = Math.max(1, Math.min(180, Math.round(estimatedMinutes)));
    batch.update(doc(db, 'orders', order.id), {
      status,
      estimatedMinutes: clampedMins,
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'orderTracking', order.orderCode), {
      status,
      estimatedMinutes: clampedMins,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();

    // Points : une seule fois par commande, et jamais sur un montant incohérent.
    if (status === 'paid' && price.status === 'ok') {
      const earned = Math.floor(price.expectedTotal) * (doublePointsActive ? 2 : 1);
      if (earned < 1) return;
      const acctRef = doc(db, 'loyaltyAccounts', order.ownerId);
      const ledgerRef = doc(db, 'loyaltyTransactions', order.id);
      await runTransaction(db, async (tx) => {
        const ledger = await tx.get(ledgerRef);
        const snap = await tx.get(acctRef);
        if (ledger.exists() || !snap.exists()) return;
        const cur = snap.data() as LoyaltyAccountRecord;
        const nextLifetime = cur.lifetimePoints + earned;
        tx.set(ledgerRef, { ownerId: order.ownerId, points: earned, createdAt: serverTimestamp() });
        tx.update(acctRef, {
          points: cur.points + earned,
          lifetimePoints: nextLifetime,
          tier: computeTier(nextLifetime),
          updatedAt: serverTimestamp(),
        });
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function cancelOwnOrder(orderId: string, orderCode: string): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'orders', orderId), { status: 'cancelled', updatedAt: serverTimestamp() });
    batch.update(doc(db, 'orderTracking', orderCode), { status: 'cancelled', updatedAt: serverTimestamp() });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `orders/${orderId}`);
  }
}

// ---------------- Reservations ----------------

export async function createReservation(input: {
  ownerId: string;
  guestName: string;
  guestPhone: string;
  partySize: number;
  date: string;
  timeSlot: string;
  seatingZone: SeatingZone;
  notes: string;
}): Promise<string> {
  const id = makeDocId('res');
  try {
    await setDoc(doc(db, 'reservations', id), {
      ownerId: input.ownerId,
      guestName: input.guestName.trim().slice(0, 80),
      guestPhone: input.guestPhone.trim().slice(0, 24),
      partySize: Math.max(1, Math.min(20, Math.round(input.partySize))),
      date: input.date,
      timeSlot: input.timeSlot,
      seatingZone: input.seatingZone,
      notes: input.notes.trim().slice(0, 300),
      status: 'pending' as ReservationStatus,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `reservations/${id}`);
  }
}

export async function fetchUserReservations(ownerId: string): Promise<ReservationRecord[]> {
  try {
    const q = query(
      collection(db, 'reservations'),
      where('ownerId', '==', ownerId),
      orderBy('createdAt', 'desc'),
      limit(25),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ReservationRecord, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'reservations');
  }
}

export async function fetchAllReservationsAdmin(): Promise<ReservationRecord[]> {
  try {
    const q = query(collection(db, 'reservations'), orderBy('createdAt', 'desc'), limit(60));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ReservationRecord, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'reservations');
  }
}

export async function updateReservationStatusAdmin(id: string, status: ReservationStatus): Promise<void> {
  try {
    await updateDoc(doc(db, 'reservations', id), { status, updatedAt: serverTimestamp() });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `reservations/${id}`);
  }
}

export async function cancelOwnReservation(id: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'reservations', id), { status: 'cancelled', updatedAt: serverTimestamp() });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `reservations/${id}`);
  }
}

// ---------------- Group Table Sessions ----------------

export async function createGroupSession(
  hostId: string,
  hostName: string,
  tableNumber: string,
): Promise<string> {
  const code = generateGroupCode();
  try {
    await setDoc(doc(db, 'groupSessions', code), {
      code,
      tableNumber: tableNumber.trim().slice(0, 20) || 'T01',
      hostId,
      hostName: hostName.trim().slice(0, 60) || 'Host',
      status: 'open',
      items: [],
      totalTnd: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return code;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `groupSessions/${code}`);
  }
}

export function subscribeGroupSession(
  code: string,
  onData: (session: GroupSessionRecord | null) => void,
): Unsubscribe {
  const clean = code.trim().toUpperCase();
  return onSnapshot(
    doc(db, 'groupSessions', clean),
    (snap) => {
      onData(snap.exists() ? (snap.data() as GroupSessionRecord) : null);
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, `groupSessions/${clean}`);
    },
  );
}

export async function updateGroupSessionItems(
  code: string,
  items: GroupSessionItem[],
): Promise<void> {
  const bounded = items.slice(0, 40);
  const totalTnd = Number(
    bounded.reduce((sum, i) => sum + i.unitPriceTnd * i.quantity, 0).toFixed(3),
  );
  try {
    await updateDoc(doc(db, 'groupSessions', code), {
      items: bounded,
      totalTnd,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `groupSessions/${code}`);
  }
}

export async function closeGroupSession(code: string, status: 'submitted' | 'closed'): Promise<void> {
  try {
    await updateDoc(doc(db, 'groupSessions', code), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `groupSessions/${code}`);
  }
}

// ---------------- Waiter / Service Requests ----------------

export async function createServiceRequest(input: {
  ownerId: string;
  tableNumber: string;
  requestType: ServiceRequestType;
  note: string;
}): Promise<string> {
  const id = makeDocId('srv');
  try {
    await setDoc(doc(db, 'serviceRequests', id), {
      ownerId: input.ownerId,
      tableNumber: input.tableNumber.trim().slice(0, 20) || 'T01',
      requestType: input.requestType,
      note: input.note.trim().slice(0, 160),
      status: 'open' as ServiceRequestStatus,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `serviceRequests/${id}`);
  }
}

export function subscribeServiceRequestsAdmin(
  onData: (reqs: ServiceRequestRecord[]) => void,
): Unsubscribe {
  const q = query(collection(db, 'serviceRequests'), orderBy('createdAt', 'desc'), limit(40));
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ServiceRequestRecord, 'id'>) })));
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'serviceRequests');
    },
  );
}

export async function updateServiceRequestStatus(
  id: string,
  status: ServiceRequestStatus,
): Promise<void> {
  try {
    await updateDoc(doc(db, 'serviceRequests', id), { status, updatedAt: serverTimestamp() });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `serviceRequests/${id}`);
  }
}

// ---------------- Loyalty Account ----------------

export async function fetchOrInitLoyaltyAccount(uid: string): Promise<LoyaltyAccountRecord> {
  const ref = doc(db, 'loyaltyAccounts', uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) return snap.data() as LoyaltyAccountRecord;
    const referralCode = `MEM-${randomCode(6)}`;
    await setDoc(ref, {
      ownerId: uid,
      points: 0,
      lifetimePoints: 0,
      tier: 'classic',
      referralCode,
      updatedAt: serverTimestamp(),
    });
    return { ownerId: uid, points: 0, lifetimePoints: 0, tier: 'classic', referralCode };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `loyaltyAccounts/${uid}`);
  }
}

// ---------------- Site Brand / Theme Config ----------------

export async function fetchSiteConfig(): Promise<SiteConfigRecord> {
  try {
    const snap = await getDoc(doc(db, 'siteConfig', 'main'));
    if (!snap.exists()) return DEFAULT_SITE_CONFIG;
    return snap.data() as SiteConfigRecord;
  } catch {
    return DEFAULT_SITE_CONFIG;
  }
}

export async function saveSiteConfig(cfg: Omit<SiteConfigRecord, 'updatedAt'>): Promise<void> {
  try {
    await setDoc(doc(db, 'siteConfig', 'main'), {
      brandName: cfg.brandName.trim().slice(0, 60) || 'Mon établissement',
      themePreset: cfg.themePreset,
      doublePointsActive: Boolean(cfg.doublePointsActive),
      wifiName: cfg.wifiName.trim().slice(0, 60),
      wifiPassword: cfg.wifiPassword.trim().slice(0, 60),
      modules: cfg.modules,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'siteConfig/main');
  }
}

export async function checkIsAdminRecord(uid: string): Promise<boolean> {
  try {
    const snap = await getDoc(doc(db, 'admins', uid));
    return snap.exists();
  } catch {
    return false;
  }
}
