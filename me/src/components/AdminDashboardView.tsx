import { QRCodeSVG } from 'qrcode.react';
import { Bell, Loader2, LogOut, Palette, Plus, QrCode, RefreshCw, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { THEME_PRESETS } from '../data/seedCatalog';
import {
  CATEGORY_LABELS,
  formatTnd,
  ORDER_STATUS_LABELS,
  RESERVATION_STATUS_LABELS,
  SEATING_LABELS,
  SERVICE_MODE_LABELS,
  SERVICE_REQUEST_LABELS,
} from '../data/translations';
import {
  fetchAllReservationsAdmin,
  removeMenuItem,
  saveSiteConfig,
  seedMenuCatalog,
  subscribeAllOrdersAdmin,
  subscribeServiceRequestsAdmin,
  updateOrderStatusAdmin,
  updateReservationStatusAdmin,
  updateServiceRequestStatus,
  upsertMenuItem,
} from '../lib/businessService';
import { checkOrderPrice } from '../lib/orderPricing';
import { priceSources } from '../lib/priceSources';
import type {
  Language,
  MenuCategory,
  MenuItem,
  OrderRecord,
  OrderStatus,
  ReservationRecord,
  ReservationStatus,
  ServiceRequestRecord,
  SiteConfigRecord,
  ThemePreset,
} from '../types/hospitality';

interface AdminDashboardViewProps {
  lang: Language;
  menuItems: MenuItem[];
  fromFirestore: boolean;
  siteConfig: SiteConfigRecord;
  onRefreshMenu: () => Promise<void>;
  onConfigChanged: (cfg: SiteConfigRecord) => void;
  onSignOut: () => Promise<void>;
}

const KDS_STATUSES: OrderStatus[] = [
  'new',
  'accepted',
  'preparing',
  'ready',
  'served',
  'paid',
  'cancelled',
];

const RES_STATUSES: ReservationStatus[] = ['pending', 'confirmed', 'seated', 'completed', 'cancelled'];
export function AdminDashboardView({
  lang,
  menuItems,
  fromFirestore,
  siteConfig,
  onRefreshMenu,
  onConfigChanged,
  onSignOut,
}: AdminDashboardViewProps) {
  const [tab, setTab] = useState<'kds' | 'alerts' | 'reservations' | 'menu' | 'qr' | 'theme'>('kds');
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [alerts, setAlerts] = useState<ServiceRequestRecord[]>([]);
  const [reservations, setReservations] = useState<ReservationRecord[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [seeding, setSeeding] = useState(false);

  // Add item form
  const [showAdd, setShowAdd] = useState(false);
  const [newNameFr, setNewNameFr] = useState('');
  const [newNameEn, setNewNameEn] = useState('');
  const [newDescFr, setNewDescFr] = useState('');
  const [newPrice, setNewPrice] = useState('12.5');
  const [newCategory, setNewCategory] = useState<MenuCategory>('main');
  const [newPrep, setNewPrep] = useState('10');

  // QR generator
  const [qrTable, setQrTable] = useState('T01');

  // Theme / Brand editor local draft
  const [draftBrand, setDraftBrand] = useState(siteConfig.brandName);
  const [draftTheme, setDraftTheme] = useState<ThemePreset>(siteConfig.themePreset);
  const [draftModules, setDraftModules] = useState(siteConfig.modules);
  const [draftDouble, setDraftDouble] = useState(siteConfig.doublePointsActive);
  const [draftWifiName, setDraftWifiName] = useState(siteConfig.wifiName);
  const [draftWifiPass, setDraftWifiPass] = useState(siteConfig.wifiPassword);
  const [savingTheme, setSavingTheme] = useState(false);
  const [savedMsg, setSavedMsg] = useState('');

  useEffect(() => {
    const unsubOrders = subscribeAllOrdersAdmin(setOrders);
    const unsubAlerts = subscribeServiceRequestsAdmin(setAlerts);
    return () => {
      unsubOrders();
      unsubAlerts();
    };
  }, []);

  const loadReservations = useCallback(async () => {
    try {
      const list = await fetchAllReservationsAdmin();
      setReservations(list);
    } catch (err) {
      console.error(err);
    }
  }, []);

  useEffect(() => {
    void loadReservations();
  }, [loadReservations]);

  const activeOrders = orders.filter((o) => !['paid', 'completed', 'cancelled'].includes(o.status));
  const openAlerts = alerts.filter((a) => a.status !== 'resolved');
  const totalSales = orders
    .filter((o) => o.status !== 'cancelled')
    .reduce((sum, o) => sum + o.totalTnd, 0);

  const qrUrl = `${window.location.origin}/?table=${encodeURIComponent(qrTable.trim() || 'T01')}`;

  const handleSaveTheme = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingTheme(true);
    setSavedMsg('');
    try {
      const next: SiteConfigRecord = {
        brandName: draftBrand.trim() || 'Mon établissement',
        themePreset: draftTheme,
        doublePointsActive: draftDouble,
        wifiName: draftWifiName.trim(),
        wifiPassword: draftWifiPass.trim(),
        modules: draftModules,
      };
      await saveSiteConfig(next);
      onConfigChanged(next);
      setSavedMsg(lang === 'fr' ? 'Configuration enregistrée.' : 'Configuration saved.');
    } finally {
      setSavingTheme(false);
    }
  };

  return (
    <section className="max-w-7xl mx-auto px-5 sm:px-8 py-10 space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium mb-1" style={{ color: 'var(--text-muted)' }}>
            KDS · Live Sync · RBAC Verified
          </p>
          <h1 className="font-display text-4xl sm:text-5xl font-bold uppercase">
            {lang === 'fr' ? 'Espace Équipe & Admin' : 'Staff & Admin Console'}
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              void loadReservations();
              void onRefreshMenu();
            }}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border text-xs font-semibold cursor-pointer"
            style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>{lang === 'fr' ? 'Actualiser' : 'Refresh'}</span>
          </button>
          <button
            type="button"
            onClick={() => void onSignOut()}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border text-xs font-semibold cursor-pointer"
            style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>{lang === 'fr' ? 'Déconnexion' : lang === 'ar' ? 'تسجيل الخروج' : 'Sign out'}</span>
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 py-5 border-y" style={{ borderColor: 'var(--border)' }}>
        <div>
          <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
            {lang === 'fr' ? 'Commandes en cours' : 'Active KDS tickets'}
          </div>
          <div className="text-3xl font-bold tabular-nums mt-1">{activeOrders.length}</div>
        </div>
        <div>
          <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
            {lang === 'fr' ? 'Chiffre enregistré' : 'Recorded sales'}
          </div>
          <div className="text-3xl font-bold tabular-nums mt-1" style={{ color: 'var(--accent)' }}>
            {formatTnd(totalSales)}
          </div>
        </div>
        <div>
          <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
            {lang === 'fr' ? 'Appels serveur ouverts' : 'Open waiter alerts'}
          </div>
          <div className="text-3xl font-bold tabular-nums mt-1">{openAlerts.length}</div>
        </div>
        <div>
          <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
            {lang === 'fr' ? 'Produits actifs' : 'Active menu items'}
          </div>
          <div className="text-3xl font-bold tabular-nums mt-1">
            {menuItems.filter((m) => m.available).length}/{menuItems.length}
          </div>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {(
          [
            { id: 'kds', label: `KDS (${orders.length})` },
            { id: 'alerts', label: `${lang === 'fr' ? 'Alertes' : 'Alerts'} (${openAlerts.length})`, icon: Bell },
            { id: 'reservations', label: `${lang === 'fr' ? 'Tables' : 'Bookings'} (${reservations.length})` },
            { id: 'menu', label: lang === 'fr' ? 'Carte & Prix' : 'Menu' },
            { id: 'qr', label: 'QR Tables', icon: QrCode },
            { id: 'theme', label: lang === 'fr' ? 'Thème & Marque' : 'Brand & Theme', icon: Palette },
          ] as const
        ).map((t) => {
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className="px-4 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer border transition-colors"
              style={{
                backgroundColor: active ? 'var(--accent)' : 'var(--surface)',
                color: active ? 'var(--accent-ink)' : 'var(--text-muted)',
                borderColor: active ? 'var(--accent)' : 'var(--border)',
              }}
            >
              {t.label}
            </button>
          );
        })}
      </div>

      {/* Tab 1: Live KDS */}
      {tab === 'kds' && (
        <div className="overflow-x-auto themed-card">
          {orders.length === 0 ? (
            <p className="p-8 text-sm text-center" style={{ color: 'var(--text-muted)' }}>
              {lang === 'fr' ? 'Aucune commande reçue.' : 'No orders received yet.'}
            </p>
          ) : (
            <table className="w-full text-sm text-start">
              <thead className="border-b text-xs font-medium" style={{ borderColor: 'var(--border)', color: 'var(--text-muted)' }}>
                <tr>
                  <th className="py-3 px-4 text-start">Code</th>
                  <th className="py-3 px-4 text-start">{lang === 'fr' ? 'Client' : 'Guest'}</th>
                  <th className="py-3 px-4 text-start">{lang === 'fr' ? 'Service' : 'Mode'}</th>
                  <th className="py-3 px-4 text-start">{lang === 'fr' ? 'Détails' : 'Items'}</th>
                  <th className="py-3 px-4 text-start">Total</th>
                  <th className="py-3 px-4 text-start">{lang === 'fr' ? 'Statut KDS' : 'KDS Status'}</th>
                </tr>
              </thead>
              <tbody className="divide-y" style={{ borderColor: 'var(--border)' }}>
                {orders.map((ord) => (
                  <tr key={ord.id} className="align-top" style={{ borderColor: 'var(--border)' }}>
                    <td className="py-3.5 px-4 font-mono text-xs font-semibold whitespace-nowrap">
                      {ord.orderCode}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-semibold">{ord.customerName}</div>
                      <div className="text-xs tabular-nums" style={{ color: 'var(--text-muted)' }}>
                        {ord.customerPhone}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <div>{SERVICE_MODE_LABELS[lang][ord.serviceMode].title}</div>
                      {ord.tableNumber && (
                        <div className="text-xs font-mono" style={{ color: 'var(--accent)' }}>
                          Table {ord.tableNumber}
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-xs max-w-xs" style={{ color: 'var(--text-muted)' }}>
                      {ord.items.map((i) => `${i.quantity}× ${i.name}`).join(', ')}
                      {ord.notes && <div className="mt-1 font-medium" style={{ color: 'var(--text)' }}>Note: {ord.notes}</div>}
                    </td>
                    <td className="py-3.5 px-4 tabular-nums font-semibold whitespace-nowrap">
                      {formatTnd(ord.totalTnd)}
                      {(() => {
                        const c = checkOrderPrice(ord, priceSources(menuItems));
                        if (c.status === 'ok') return null;
                        return (
                          <div role="alert" className="text-xs text-red-400 font-semibold">
                            {c.status === 'mismatch'
                              ? `⚠ Montant attendu : ${formatTnd(c.expectedTotal)}`
                              : '⚠ Montant à vérifier'}
                          </div>
                        );
                      })()}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <select
                        value={ord.status}
                        disabled={busyId === ord.id}
                        onChange={async (e) => {
                          const next = e.target.value as OrderStatus;
                          setBusyId(ord.id);
                          try {
                            await updateOrderStatusAdmin(
                              ord,
                              next,
                              ord.estimatedMinutes,
                              siteConfig.doublePointsActive,
                              checkOrderPrice(ord, priceSources(menuItems)),
                            );
                          } finally {
                            setBusyId(null);
                          }
                        }}
                        className="px-2.5 py-1.5 rounded-lg border text-xs font-semibold focus:outline-none"
                        style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }}
                      >
                        {KDS_STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {ORDER_STATUS_LABELS[lang][s]}
                          </option>
                        ))}
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* Tab 2: Live Waiter Calls */}
      {tab === 'alerts' && (
        <div className="space-y-3">
          {alerts.length === 0 ? (
            <div className="themed-card p-8 text-center text-sm" style={{ color: 'var(--text-muted)' }}>
              {lang === 'fr' ? 'Aucun appel serveur.' : 'No service requests yet.'}
            </div>
          ) : (
            alerts.map((a) => (
              <div key={a.id} className="themed-card p-5 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="text-sm font-semibold">
                    Table {a.tableNumber} · {SERVICE_REQUEST_LABELS[lang][a.requestType]}
                  </div>
                  {a.note && (
                    <div className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
                      {a.note}
                    </div>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  {a.status === 'open' && (
                    <button
                      type="button"
                      onClick={() => void updateServiceRequestStatus(a.id, 'acknowledged')}
                      className="px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer"
                      style={{ borderColor: 'var(--accent)', color: 'var(--accent)' }}
                    >
                      {lang === 'fr' ? 'Pris en charge' : 'Acknowledge'}
                    </button>
                  )}
                  {a.status !== 'resolved' ? (
                    <button
                      type="button"
                      onClick={() => void updateServiceRequestStatus(a.id, 'resolved')}
                      className="themed-btn-accent px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer"
                    >
                      {lang === 'fr' ? 'Résolu' : 'Resolve'}
                    </button>
                  ) : (
                    <span className="text-xs" style={{ color: 'var(--reward)' }}>
                      {lang === 'fr' ? 'Terminé' : 'Resolved'}
                    </span>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Tab 3: Reservations */}
      {tab === 'reservations' && (
        <div className="overflow-x-auto themed-card">
          {reservations.length === 0 ? (
            <p className="p-8 text-sm text-center" style={{ color: 'var(--text-muted)' }}>
              {lang === 'fr' ? 'Aucune réservation.' : 'No reservations yet.'}
            </p>
          ) : (
            <table className="w-full text-sm text-start">
              <thead className="border-b text-xs" style={{ borderColor: 'var(--border)', color: 'var(--text-muted)' }}>
                <tr>
                  <th className="py-3 px-4 text-start">Date</th>
                  <th className="py-3 px-4 text-start">{lang === 'fr' ? 'Client' : 'Guest'}</th>
                  <th className="py-3 px-4 text-start">{lang === 'fr' ? 'Pers.' : 'Size'}</th>
                  <th className="py-3 px-4 text-start">{lang === 'fr' ? 'Zone' : 'Zone'}</th>
                  <th className="py-3 px-4 text-start">{lang === 'fr' ? 'Statut' : 'Status'}</th>
                </tr>
              </thead>
              <tbody className="divide-y" style={{ borderColor: 'var(--border)' }}>
                {reservations.map((res) => (
                  <tr key={res.id} style={{ borderColor: 'var(--border)' }}>
                    <td className="py-3 px-4 tabular-nums whitespace-nowrap">{res.date} · {res.timeSlot}</td>
                    <td className="py-3 px-4">
                      <div className="font-semibold">{res.guestName}</div>
                      <div className="text-xs tabular-nums" style={{ color: 'var(--text-muted)' }}>{res.guestPhone}</div>
                    </td>
                    <td className="py-3 px-4 tabular-nums">{res.partySize}</td>
                    <td className="py-3 px-4">{SEATING_LABELS[lang][res.seatingZone]}</td>
                    <td className="py-3 px-4">
                      <select
                        value={res.status}
                        onChange={async (e) => {
                          await updateReservationStatusAdmin(res.id, e.target.value as ReservationStatus);
                          await loadReservations();
                        }}
                        className="px-2.5 py-1.5 rounded-lg border text-xs font-semibold"
                        style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }}
                      >
                        {RES_STATUSES.map((s) => (
                          <option key={s} value={s}>{RESERVATION_STATUS_LABELS[lang][s]}</option>
                        ))}
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* Tab 4: Menu Manager */}
      {tab === 'menu' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            {!fromFirestore ? (
              <button
                type="button"
                disabled={seeding}
                onClick={async () => {
                  setSeeding(true);
                  try {
                    await seedMenuCatalog();
                    await onRefreshMenu();
                  } finally {
                    setSeeding(false);
                  }
                }}
                className="themed-btn-accent inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer"
              >
                {seeding && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Sync default catalog to Firestore</span>
              </button>
            ) : (
              <span className="text-xs font-semibold" style={{ color: 'var(--reward)' }}>
                Synced live with Firestore
              </span>
            )}
            <button
              type="button"
              onClick={() => setShowAdd((p) => !p)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border text-xs font-semibold cursor-pointer"
              style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface)' }}
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{lang === 'fr' ? 'Ajouter produit' : 'Add item'}</span>
            </button>
          </div>

          {showAdd && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await upsertMenuItem({
                  nameFr: newNameFr.trim(),
                  nameEn: (newNameEn || newNameFr).trim(),
                  descriptionFr: newDescFr.trim(),
                  descriptionEn: newDescFr.trim(),
                  category: newCategory,
                  priceTnd: parseFloat(newPrice) || 10,
                  imageKey: '',
                  isSignature: false,
                  isCustomizable: false,
                  builderType: 'none',
                  prepMinutes: parseInt(newPrep, 10) || 10,
                  available: true,
                  sortOrder: menuItems.length + 1,
                });
                setNewNameFr('');
                setNewNameEn('');
                setNewDescFr('');
                setShowAdd(false);
                await onRefreshMenu();
              }}
              className="themed-card p-5 grid sm:grid-cols-2 lg:grid-cols-3 gap-3"
            >
              <input value={newNameFr} onChange={(e) => setNewNameFr(e.target.value)} required placeholder="Nom (FR)" className="px-3 py-2 rounded-lg border text-sm" style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }} />
              <input value={newNameEn} onChange={(e) => setNewNameEn(e.target.value)} placeholder="Name (EN)" className="px-3 py-2 rounded-lg border text-sm" style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }} />
              <input
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value)}
                placeholder={lang === 'fr' ? 'Catégorie' : 'Category'}
                className="px-3 py-2 rounded-lg border text-sm"
                style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }}
              />
              <input value={newPrice} onChange={(e) => setNewPrice(e.target.value)} type="number" step="0.1" placeholder="Prix DT" className="px-3 py-2 rounded-lg border text-sm tabular-nums" style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }} />
              <input value={newPrep} onChange={(e) => setNewPrep(e.target.value)} type="number" placeholder="Prep min" className="px-3 py-2 rounded-lg border text-sm tabular-nums" style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }} />
              <input value={newDescFr} onChange={(e) => setNewDescFr(e.target.value)} placeholder="Description" className="px-3 py-2 rounded-lg border text-sm" style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }} />
              <div className="sm:col-span-2 lg:col-span-3 flex justify-end gap-2">
                <button type="submit" className="themed-btn-accent px-5 py-2 rounded-lg text-xs font-semibold cursor-pointer">Save</button>
              </div>
            </form>
          )}

          <div className="themed-card divide-y overflow-hidden" style={{ borderColor: 'var(--border)' }}>
            {menuItems.map((item) => (
              <div key={item.id} className="p-4 flex flex-wrap items-center justify-between gap-3" style={{ borderColor: 'var(--border)' }}>
                <div>
                  <div className="text-sm font-semibold">{lang === 'fr' ? item.nameFr : item.nameEn}</div>
                  <div className="text-xs tabular-nums" style={{ color: 'var(--text-muted)' }}>
                    {CATEGORY_LABELS[lang][item.category]} · {formatTnd(item.priceTnd)}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      await upsertMenuItem({ ...item, available: !item.available }, item.id);
                      await onRefreshMenu();
                    }}
                    className="px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer"
                    style={{
                      borderColor: item.available ? 'var(--reward)' : 'var(--danger)',
                      color: item.available ? 'var(--reward)' : 'var(--danger)',
                    }}
                  >
                    {item.available ? (lang === 'fr' ? 'Disponible' : 'In stock') : lang === 'fr' ? 'Épuisé' : 'Sold out'}
                  </button>
                  {fromFirestore && (
                    <button
                      type="button"
                      onClick={async () => {
                        await removeMenuItem(item.id);
                        await onRefreshMenu();
                      }}
                      className="p-1.5 text-red-400 cursor-pointer"
                      aria-label="Delete"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tab 5: Unique Table QR Generator */}
      {tab === 'qr' && (
        <div className="themed-card p-8 max-w-xl space-y-6">
          <div>
            <h2 className="font-display text-3xl font-bold uppercase mb-1">
              {lang === 'fr' ? 'Générateur QR par Table' : 'Table QR Code Generator'}
            </h2>
            <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
              {lang === 'fr'
                ? 'Scanné depuis un téléphone, ce QR ouvre le menu en mode Sur Place avec le numéro de table pré-rempli.'
                : 'Scanning this code automatically opens the menu in Dine-In mode pre-bound to the table number.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <input
              type="text"
              value={qrTable}
              onChange={(e) => setQrTable(e.target.value.toUpperCase())}
              className="px-4 py-2.5 rounded-lg border font-mono text-sm uppercase w-32"
              style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }}
            />
            <span className="text-xs font-mono break-all" style={{ color: 'var(--text-muted)' }}>
              {qrUrl}
            </span>
          </div>
          <div className="inline-block p-6 bg-white rounded-2xl">
            <QRCodeSVG value={qrUrl} size={180} level="H" />
          </div>
        </div>
      )}

      {/* Tab 6: Live Brand & Theme Editor */}
      {tab === 'theme' && (
        <form onSubmit={handleSaveTheme} className="themed-card p-6 sm:p-8 max-w-3xl space-y-6">
          <div>
            <h2 className="font-display text-3xl font-bold uppercase mb-1">
              {lang === 'fr' ? 'Éditeur de Thème & Marque' : 'Brand & Theme Editor'}
            </h2>
            <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
              {lang === 'fr'
                ? 'Changez instantanément toute l’identité visuelle sans modifier la logique métier (modèle SaaS multi-marques).'
                : 'Swap the entire visual identity via CSS variables without changing business logic.'}
            </p>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            {THEME_PRESETS.map((preset) => {
              const active = draftTheme === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    setDraftTheme(preset.id);
                    document.documentElement.setAttribute('data-theme', preset.id);
                  }}
                  className="p-4 rounded-xl border text-start space-y-3 cursor-pointer transition-colors"
                  style={{
                    backgroundColor: 'var(--bg)',
                    borderColor: active ? 'var(--accent)' : 'var(--border)',
                  }}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold">
                      {lang === 'fr' ? preset.nameFr : preset.nameEn}
                    </span>
                    {active && (
                      <span className="text-xs font-semibold" style={{ color: 'var(--accent)' }}>
                        Active
                      </span>
                    )}
                  </div>
                  <div className="flex gap-2">
                    {preset.swatches.map((hex) => (
                      <span
                        key={hex}
                        className="w-7 h-7 rounded-md border border-black/15"
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--text-muted)' }}>
                Brand name
              </label>
              <input
                value={draftBrand}
                onChange={(e) => setDraftBrand(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border text-sm"
                style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }}
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--text-muted)' }}>
                Wi-Fi SSID
              </label>
              <input
                value={draftWifiName}
                onChange={(e) => setDraftWifiName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border text-sm"
                style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }}
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--text-muted)' }}>
                Wi-Fi Password
              </label>
              <input
                value={draftWifiPass}
                onChange={(e) => setDraftWifiPass(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border text-sm font-mono"
                style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }}
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-6 text-sm">
            {([
              ['delivery', 'Livraison / Delivery'],
              ['takeaway', 'À emporter / Takeaway'],
              ['tableReservation', 'Réservation / Table reservation'],
              ['groupOrder', 'Commande groupe / Group order'],
              ['loyalty', 'Fidélité / Loyalty'],
              ['productBuilder', 'Composeur produits / Product builder'],
              ['callWaiter', 'Appeler serveur / Call waiter'],
            ] as [keyof typeof draftModules, string][]).map(([key, label]) => (
              <label key={key} className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draftModules[key]}
                  onChange={(e) => setDraftModules((prev) => ({ ...prev, [key]: e.target.checked }))}
                />
                <span>{label}</span>
              </label>
            ))}
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={draftDouble} onChange={(e) => setDraftDouble(e.target.checked)} />
              <span>{lang === 'fr' ? 'Campagne Points Doublés (×2)' : 'Double Points Campaign (×2)'}</span>
            </label>
          </div>

          <div className="flex items-center gap-4">
            <button
              type="submit"
              disabled={savingTheme}
              className="themed-btn-accent px-6 py-2.5 rounded-xl text-sm font-semibold cursor-pointer inline-flex items-center gap-2"
            >
              {savingTheme && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{lang === 'fr' ? 'Publier la configuration' : 'Save & publish'}</span>
            </button>
            {savedMsg && (
              <span className="text-xs font-medium" style={{ color: 'var(--reward)' }}>
                {savedMsg}
              </span>
            )}
          </div>
        </form>
      )}
    </section>
  );
}
