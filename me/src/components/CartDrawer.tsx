import type { User } from 'firebase/auth';
import { CheckCircle2, Loader2, Minus, Plus, Trash2, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  getProductMeta,
} from '../data/seedCatalog';
import { BUSINESS } from '../data/business';
import { formatTnd, SERVICE_MODE_LABELS } from '../data/translations';
import { createOrder } from '../lib/businessService';
import type { CartItem, Language, MenuItem, ServiceMode } from '../types/hospitality';

interface CartDrawerProps {
  open: boolean;
  inline?: boolean;
  lang: Language;
  user: User | null;
  serviceMode: ServiceMode;
  tableNumberDefault: string;
  doublePointsActive: boolean;
  modules: {
    delivery: boolean;
    takeaway: boolean;
  };
  cart: CartItem[];
  menuItems: MenuItem[];
  onClose: () => void;
  onChangeMode: (mode: ServiceMode) => void;
  onUpdateQty: (cartKey: string, delta: number) => void;
  onQuickAddMenu: (item: MenuItem) => void;
  onClearCart: () => void;
  onSignIn: () => Promise<void>;
  onOrderConfirmed: (orderCode: string) => void;
}

export function CartDrawer({
  open,
  inline = false,
  lang,
  user,
  serviceMode,
  tableNumberDefault,
  doublePointsActive,
  modules,
  cart,
  menuItems,
  onClose,
  onChangeMode,
  onUpdateQty,
  onQuickAddMenu,
  onClearCart,
  onSignIn,
  onOrderConfirmed,
}: CartDrawerProps) {
  const [customerName, setCustomerName] = useState(user?.displayName ?? '');
  const [customerPhone, setCustomerPhone] = useState('');
  const [tableNumber, setTableNumber] = useState(tableNumberDefault);
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [confirmedCode, setConfirmedCode] = useState<string | null>(null);

  const recommended = useMemo(() => {
    const inCart = new Set(cart.map((c) => c.menuItemId));
    const recIds = new Set<string>();
    for (const c of cart) {
      for (const id of getProductMeta(c.menuItemId).complementaryIds ?? []) {
        if (!inCart.has(id)) recIds.add(id);
      }
    }
    return menuItems.filter((m) => m.available && recIds.has(m.id)).slice(0, 2);
  }, [cart, menuItems]);

  if (!open && !inline) return null;

  const subtotal = cart.reduce((sum, item) => sum + item.unitPriceTnd * item.quantity, 0);
  const deliveryFee =
    serviceMode === 'delivery' && subtotal > 0 && subtotal < BUSINESS.freeDeliveryFrom
      ? BUSINESS.deliveryFee
      : 0;
  const total = subtotal + deliveryFee;
  const earnedPoints = Math.floor(total) * (doublePointsActive ? 2 : 1);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!user) {
      setError(
        lang === 'fr'
          ? 'Connectez-vous avec Google pour envoyer votre commande.'
          : 'Sign in with Google to submit your order.',
      );
      return;
    }
    const name = (customerName || user.displayName || '').trim();
    const phone = customerPhone.trim();
    if (!name || phone.length < 6) {
      setError(
        lang === 'fr'
          ? 'Indiquez votre nom et un numéro de téléphone valide.'
          : 'Provide your name and a valid phone number.',
      );
      return;
    }
    if (serviceMode === 'delivery' && deliveryAddress.trim().length < 5) {
      setError(
        lang === 'fr'
          ? 'Adresse de livraison requise.'
          : 'Delivery address required.',
      );
      return;
    }

    setSubmitting(true);
    try {
      const { orderCode } = await createOrder({
        ownerId: user.uid,
        customerName: name,
        customerPhone: phone,
        serviceMode,
        tableNumber: tableNumber || tableNumberDefault,
        deliveryAddress,
        notes,
        cart,
        subtotalTnd: subtotal,
        deliveryFeeTnd: deliveryFee,
        totalTnd: total,
      });
      setConfirmedCode(orderCode);
      onClearCart();
    } catch (err) {
      console.error(err);
      setError(
        lang === 'fr'
          ? 'Impossible d’enregistrer la commande.'
          : 'Could not place the order.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className={inline ? 'h-full' : 'fixed inset-0 z-50 flex justify-end bg-black/60'}>
      {!inline && <button type="button" className="flex-1 cursor-default" aria-label="Close" onClick={onClose} />}
      <aside
        className="w-full max-w-md h-full flex flex-col border-s"
        style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
      >
        <div
          className="px-6 h-16 border-b flex items-center justify-between shrink-0"
          style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
        >
          <h2 className="font-display text-2xl font-bold uppercase">
            {lang === 'fr' ? 'Votre panier' : lang === 'ar' ? 'سلتك' : 'Your Bag'}
          </h2>
          {!inline && (
            <button type="button" onClick={onClose} className="p-2 cursor-pointer" aria-label="Close">
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        {confirmedCode ? (
          <div className="flex-1 flex flex-col items-center justify-center px-8 text-center">
            <CheckCircle2 className="w-12 h-12 mb-4" style={{ color: 'var(--reward)' }} />
            <h3 className="font-display text-3xl font-bold uppercase mb-2">
              {lang === 'fr' ? 'Commande envoyée' : lang === 'ar' ? 'تم إرسال الطلب' : 'Order Sent'}
            </h3>
            <p className="text-sm mb-5 leading-relaxed" style={{ color: 'var(--text-muted)' }}>
              {lang === 'fr'
                ? 'Conservez ce code pour suivre votre commande en temps réel.'
                : 'Save this code to track kitchen progress in real time.'}
            </p>
            <div
              className="px-5 py-3 rounded-xl font-mono text-lg font-semibold tracking-wider border mb-6"
              style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
            >
              {confirmedCode}
            </div>
            <button
              type="button"
              onClick={() => {
                const code = confirmedCode;
                setConfirmedCode(null);
                onClose();
                onOrderConfirmed(code);
              }}
              className="themed-btn-accent w-full py-3 text-sm font-semibold rounded-xl cursor-pointer"
            >
              {lang === 'fr' ? 'Suivre ma commande' : lang === 'ar' ? 'تتبع طلبي' : 'Track order'}
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex-1 flex flex-col min-h-0">
            <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
              {/* Mode selector */}
              <div
                className="grid grid-cols-3 gap-1 p-1 rounded-xl"
                style={{ backgroundColor: 'var(--surface)' }}
              >
                {([
                  'dine_in',
                  ...(modules.takeaway ? ['takeaway'] : []),
                  ...(modules.delivery ? ['delivery'] : []),
                ] as ServiceMode[]).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => onChangeMode(mode)}
                    className="py-2 px-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                    style={{
                      backgroundColor: serviceMode === mode ? 'var(--accent)' : 'transparent',
                      color: serviceMode === mode ? 'var(--accent-ink)' : 'var(--text-muted)',
                    }}
                  >
                    {SERVICE_MODE_LABELS[lang][mode].title}
                  </button>
                ))}
              </div>

              {cart.length === 0 ? (
                <div className="py-12 text-center border-y" style={{ borderColor: 'var(--border)' }}>
                  <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
                    {lang === 'fr'
                      ? 'Votre panier est vide.'
                      : lang === 'ar'
                        ? 'السلة فارغة حالياً.'
                        : 'Your bag is empty.'}
                  </p>
                </div>
              ) : (
                <ul className="divide-y border-y" style={{ borderColor: 'var(--border)' }}>
                  {cart.map((item) => (
                    <li key={item.cartKey} className="py-4 flex items-start justify-between gap-4" style={{ borderColor: 'var(--border)' }}>
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-semibold">
                          {lang === 'fr' ? item.nameFr : item.nameEn}
                        </div>
                        {item.customizationSummary && (
                          <div className="text-xs mt-0.5 leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                            {item.customizationSummary}
                          </div>
                        )}
                        <div className="text-xs tabular-nums mt-1.5 font-semibold">
                          {formatTnd(item.unitPriceTnd * item.quantity)}
                        </div>
                      </div>
                      <div
                        className="inline-flex items-center border rounded-lg shrink-0"
                        style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
                      >
                        <button
                          type="button"
                          onClick={() => onUpdateQty(item.cartKey, -1)}
                          className="p-1.5 cursor-pointer"
                          aria-label="Decrease"
                        >
                          {item.quantity === 1 ? <Trash2 className="w-3.5 h-3.5" /> : <Minus className="w-3.5 h-3.5" />}
                        </button>
                        <span className="w-6 text-center text-xs font-medium tabular-nums">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => onUpdateQty(item.cartKey, 1)}
                          className="p-1.5 cursor-pointer"
                          aria-label="Increase"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}

              {/* Complementary recommendations */}
              {recommended.length > 0 && (
                <div className="space-y-2.5">
                  <div className="text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
                    {lang === 'fr' ? 'À ajouter avec votre commande' : lang === 'ar' ? 'يُقترح مع طلبك' : 'Pairs well with your order'}
                  </div>
                  <div className="space-y-2">
                    {recommended.map((rec) => (
                      <div
                        key={rec.id}
                        className="p-3 rounded-xl border flex items-center justify-between gap-3"
                        style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-semibold truncate">
                            {lang === 'fr' ? rec.nameFr : rec.nameEn}
                          </div>
                          <div className="text-[11px] tabular-nums" style={{ color: 'var(--text-muted)' }}>
                            {formatTnd(rec.priceTnd)}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onQuickAddMenu(rec)}
                          className="px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer border"
                          style={{ borderColor: 'var(--accent)', color: 'var(--accent)' }}
                        >
                          + {lang === 'fr' ? 'Ajouter' : 'Add'}
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {cart.length > 0 && (
                <div className="space-y-3">
                  {!user && (
                    <div
                      className="p-4 rounded-xl border space-y-2.5"
                      style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
                    >
                      <p className="text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                        {lang === 'fr'
                          ? 'Connectez-vous avec Google pour commander et cumuler vos points fidélité.'
                          : 'Sign in with Google to send your order and earn loyalty points.'}
                      </p>
                      <button
                        type="button"
                        onClick={onSignIn}
                        className="w-full py-2.5 rounded-lg text-xs font-semibold cursor-pointer"
                        style={{ backgroundColor: 'var(--text)', color: 'var(--bg)' }}
                      >
                        {lang === 'fr' ? 'Continuer avec Google' : 'Continue with Google'}
                      </button>
                    </div>
                  )}

                  <input
                    type="text"
                    required
                    value={customerName || user?.displayName || ''}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder={lang === 'fr' ? 'Nom complet' : 'Full name'}
                    className="w-full px-3.5 py-2.5 rounded-lg border text-sm focus:outline-none"
                    style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--text)' }}
                  />
                  <input
                    type="tel"
                    required
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder={lang === 'fr' ? 'Téléphone tunisien (+216 ...)' : 'Phone (+216 ...)'}
                    className="w-full px-3.5 py-2.5 rounded-lg border text-sm focus:outline-none"
                    style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--text)' }}
                  />
                  {serviceMode === 'dine_in' && (
                    <input
                      type="text"
                      value={tableNumber}
                      onChange={(e) => setTableNumber(e.target.value)}
                      placeholder={lang === 'fr' ? 'Numéro de table (ex. T04)' : 'Table number (e.g. T04)'}
                      className="w-full px-3.5 py-2.5 rounded-lg border text-sm focus:outline-none"
                      style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--text)' }}
                    />
                  )}
                  {serviceMode === 'delivery' && (
                    <input
                      type="text"
                      required
                      value={deliveryAddress}
                      onChange={(e) => setDeliveryAddress(e.target.value)}
                      placeholder={lang === 'fr' ? 'Adresse de livraison' : 'Delivery address'}
                      className="w-full px-3.5 py-2.5 rounded-lg border text-sm focus:outline-none"
                      style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--text)' }}
                    />
                  )}
                  <textarea
                    rows={2}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder={lang === 'fr' ? 'Note pour la cuisine / allergies' : 'Kitchen note / allergies'}
                    className="w-full px-3.5 py-2.5 rounded-lg border text-sm focus:outline-none resize-none"
                    style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--text)' }}
                  />
                </div>
              )}

              {error && <p className="text-xs font-medium text-red-400">{error}</p>}
            </div>

            {cart.length > 0 && (
              <div
                className="border-t px-6 py-4 space-y-3 shrink-0"
                style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
              >
                <div className="space-y-1.5 text-sm">
                  <div className="flex justify-between" style={{ color: 'var(--text-muted)' }}>
                    <span>{lang === 'fr' ? 'Sous-total' : 'Subtotal'}</span>
                    <span className="tabular-nums">{formatTnd(subtotal)}</span>
                  </div>
                  {serviceMode === 'delivery' && (
                    <div className="flex justify-between" style={{ color: 'var(--text-muted)' }}>
                      <span>{lang === 'fr' ? 'Livraison' : 'Delivery'}</span>
                      <span className="tabular-nums">
                        {deliveryFee === 0 ? (lang === 'fr' ? 'Gratuite' : 'Free') : formatTnd(deliveryFee)}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between" style={{ color: 'var(--text-muted)' }}>
                    <span>{lang === 'fr' ? 'Calories (indicatif)' : 'Calories (approx.)'}</span>
                    <span className="tabular-nums">≈ {cart.reduce((n, i) => n + (i.calories ?? getProductMeta(i.menuItemId).calories) * i.quantity, 0)} kcal</span>
                  </div>
                  <div className="flex justify-between font-semibold pt-2 border-t" style={{ borderColor: 'var(--border)' }}>
                    <span>{lang === 'fr' ? 'Total (espèces ou carte sur place)' : 'Total (cash or card at venue)'}</span>
                    <span className="tabular-nums">{formatTnd(total)}</span>
                  </div>
                  <div className="flex justify-between text-xs font-medium">
                    <span style={{ color: 'var(--text-muted)' }}>
                      {doublePointsActive ? 'Points fidélité (×2)' : lang === 'fr' ? 'Points estimés' : 'Estimated points'}
                    </span>
                    <span className="tabular-nums font-semibold" style={{ color: 'var(--reward)' }}>
                      +{earnedPoints} pts
                    </span>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting || !user}
                  className="themed-btn-accent w-full py-3 text-sm font-semibold rounded-xl disabled:opacity-45 flex items-center justify-center gap-2 cursor-pointer"
                >
                  {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>{lang === 'fr' ? 'Envoyer la commande' : lang === 'ar' ? 'إرسال الطلب' : 'Place order'}</span>
                </button>
              </div>
            )}
          </form>
        )}
      </aside>
    </div>
  );
}
