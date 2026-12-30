import type { User } from 'firebase/auth';
import { Copy, Loader2, Plus, Send, Trash2, Users } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { formatTnd } from '../data/translations';
import {
  closeGroupSession,
  createGroupSession,
  createOrder,
  subscribeGroupSession,
  updateGroupSessionItems,
} from '../lib/businessService';
import { MAX_ORDER_LINES } from '../lib/orderPricing';
import type { GroupSessionItem, GroupSessionRecord, Language, MenuItem } from '../types/hospitality';

interface GroupOrderViewProps {
  lang: Language;
  user: User | null;
  menuItems: MenuItem[];
  defaultTable: string;
  initialCode?: string;
  onSignIn: () => Promise<void>;
  onOrderSent: (orderCode: string) => void;
}

export function GroupOrderView({
  lang,
  user,
  menuItems,
  defaultTable,
  initialCode = '',
  onSignIn,
  onOrderSent,
}: GroupOrderViewProps) {
  const [tableNumber, setTableNumber] = useState(defaultTable || 'T04');
  const [joinCode, setJoinCode] = useState(initialCode);
  const [activeCode, setActiveCode] = useState(initialCode);
  const [session, setSession] = useState<GroupSessionRecord | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');
  const [hostPhone, setHostPhone] = useState('');

  useEffect(() => {
    if (!user || !activeCode || !/^[A-Z0-9]{6}$/.test(activeCode)) {
      setSession(null);
      return;
    }
    const unsub = subscribeGroupSession(activeCode, (data) => {
      setSession(data);
      if (!data) {
        setError(
          lang === 'fr'
            ? 'Aucune session trouvée pour ce code.'
            : 'No open session found for this code.',
        );
      } else {
        setError('');
      }
    });
    return unsub;
  }, [activeCode, user, lang]);

  const byMember = useMemo(() => {
    if (!session) return [];
    const map = new Map<string, { name: string; total: number; items: GroupSessionItem[] }>();
    for (const item of session.items) {
      const existing = map.get(item.memberId) ?? { name: item.memberName, total: 0, items: [] };
      existing.items.push(item);
      existing.total += item.unitPriceTnd * item.quantity;
      map.set(item.memberId, existing);
    }
    return Array.from(map.entries()).map(([id, data]) => ({ id, ...data }));
  }, [session]);

  const handleCreate = async () => {
    if (!user) return;
    setError('');
    setBusy(true);
    try {
      const code = await createGroupSession(user.uid, user.displayName || 'Hôte', tableNumber);
      setActiveCode(code);
      setJoinCode(code);
    } catch (err) {
      console.error(err);
      setError(lang === 'fr' ? 'Impossible de créer la session.' : 'Could not create session.');
    } finally {
      setBusy(false);
    }
  };

  const handleAddItem = async (dish: MenuItem) => {
    if (!user || !session || session.status !== 'open') return;
    if (session.items.length >= MAX_ORDER_LINES) {
      setError(lang === 'fr' ? `Commande limitée à ${MAX_ORDER_LINES} articles.` : `Order limited to ${MAX_ORDER_LINES} items.`);
      return;
    }
    setBusy(true);
    try {
      const next: GroupSessionItem[] = [
        ...session.items,
        {
          itemId: `${dish.id}-${Date.now().toString(36)}`,
          menuItemId: dish.id,
          memberId: user.uid,
          memberName: user.displayName || 'Invité',
          name: lang === 'fr' ? dish.nameFr : dish.nameEn,
          unitPriceTnd: dish.priceTnd,
          quantity: 1,
          customizationSummary: '',
        },
      ];
      await updateGroupSessionItems(session.code, next);
    } finally {
      setBusy(false);
    }
  };

  const handleRemoveItem = async (itemId: string) => {
    if (!session || session.status !== 'open') return;
    const next = session.items.filter((i) => i.itemId !== itemId);
    await updateGroupSessionItems(session.code, next);
  };

  const handleConfirmGroupOrder = async () => {
    if (!user || !session || session.items.length === 0) return;
    if (hostPhone.trim().length < 6) {
      setError(lang === 'fr' ? 'Indiquez le numéro de téléphone de l’hôte.' : 'Enter the host phone number.');
      return;
    }
    if (session.items.length > MAX_ORDER_LINES) {
      setError(lang === 'fr' ? `Retirez des articles : ${MAX_ORDER_LINES} maximum.` : `Remove items: ${MAX_ORDER_LINES} maximum.`);
      return;
    }
    setBusy(true);
    try {
      const { orderCode } = await createOrder({
        ownerId: user.uid,
        customerName: `${session.hostName} (Table ${session.tableNumber})`,
        customerPhone: hostPhone.trim(),
        serviceMode: 'dine_in',
        tableNumber: session.tableNumber,
        deliveryAddress: '',
        notes: `Commande collective #${session.code} · ${byMember.length} participant(s)`,
        cart: session.items.map((i) => ({
          cartKey: i.itemId,
          menuItemId: i.menuItemId,
          nameFr: `${i.name} (${i.memberName})`,
          nameEn: `${i.name} (${i.memberName})`,
          unitPriceTnd: i.unitPriceTnd,
          quantity: i.quantity,
          imageKey: '',
          customizationSummary: i.customizationSummary,
        })),
        subtotalTnd: session.totalTnd,
        deliveryFeeTnd: 0,
        totalTnd: session.totalTnd,
      });
      await closeGroupSession(session.code, 'submitted');
      onOrderSent(orderCode);
    } catch (err) {
      console.error(err);
      setError(lang === 'fr' ? 'Erreur lors de l’envoi.' : 'Failed to submit order.');
    } finally {
      setBusy(false);
    }
  };

  if (!user) {
    return (
      <section className="max-w-xl mx-auto px-5 sm:px-8 py-20 text-center space-y-5">
        <Users className="w-10 h-10 mx-auto" style={{ color: 'var(--accent)' }} />
        <h1 className="font-display text-4xl font-bold uppercase">
          {lang === 'fr' ? 'Commande collective' : lang === 'ar' ? 'طلب جماعي للطاولة' : 'Group Table Ordering'}
        </h1>
        <p className="text-sm leading-relaxed" style={{ color: 'var(--text-muted)' }}>
          {lang === 'fr'
            ? 'Créez une session de table et invitez vos amis avec un code court. Chacun commande depuis son téléphone et suit sa propre addition.'
            : 'Create a shared table session with a short code. Everyone adds their own items from their phone and sees their personal bill.'}
        </p>
        <button
          type="button"
          onClick={onSignIn}
          className="themed-btn-accent px-6 py-3 rounded-xl text-sm font-semibold cursor-pointer"
        >
          {lang === 'fr' ? 'Continuer avec Google' : 'Continue with Google'}
        </button>
      </section>
    );
  }

  return (
    <section className="max-w-6xl mx-auto px-5 sm:px-8 py-12 space-y-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium mb-1" style={{ color: 'var(--text-muted)' }}>
            {lang === 'fr' ? 'Synchronisation temps réel' : 'Real-time table sync'}
          </p>
          <h1 className="font-display text-4xl sm:text-5xl font-bold uppercase">
            {lang === 'fr' ? 'Commande collective' : lang === 'ar' ? 'الطلب الجماعي' : 'Group Order'}
          </h1>
        </div>
      </div>

      {!session ? (
        <div className="grid md:grid-cols-2 gap-6">
          <div className="themed-card p-6 space-y-4">
            <h2 className="font-display text-2xl font-bold uppercase">
              {lang === 'fr' ? 'Créer une table' : 'Start a table session'}
            </h2>
            <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
              {lang === 'fr'
                ? 'Obtenez un code à 6 caractères à partager autour de la table.'
                : 'Get a 6-character code to share with everyone at your table.'}
            </p>
            <input
              type="text"
              value={tableNumber}
              onChange={(e) => setTableNumber(e.target.value)}
              placeholder="Table (ex. T04)"
              className="w-full px-3.5 py-2.5 rounded-lg border text-sm focus:outline-none"
              style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }}
            />
            <button
              type="button"
              disabled={busy}
              onClick={handleCreate}
              className="themed-btn-accent w-full py-3 rounded-xl text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer"
            >
              {busy && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{lang === 'fr' ? 'Créer la session' : 'Create session'}</span>
            </button>
          </div>

          <div className="themed-card p-6 space-y-4">
            <h2 className="font-display text-2xl font-bold uppercase">
              {lang === 'fr' ? 'Rejoindre une table' : 'Join a session'}
            </h2>
            <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
              {lang === 'fr'
                ? 'Saisissez le code partagé par l’hôte de votre table.'
                : 'Enter the 6-character code shared by your table host.'}
            </p>
            <input
              type="text"
              maxLength={6}
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
              placeholder="AB12CD"
              className="w-full px-3.5 py-2.5 rounded-lg border font-mono text-sm tracking-widest uppercase focus:outline-none"
              style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }}
            />
            <button
              type="button"
              onClick={() => setActiveCode(joinCode.trim().toUpperCase())}
              className="w-full py-3 rounded-xl text-sm font-semibold border cursor-pointer"
              style={{ borderColor: 'var(--border)', color: 'var(--text)' }}
            >
              {lang === 'fr' ? 'Rejoindre' : 'Join table'}
            </button>
          </div>
        </div>
      ) : (
        <div className="grid lg:grid-cols-12 gap-8 items-start">
          {/* Quick Add Menu */}
          <div className="lg:col-span-7 space-y-5">
            <div className="themed-card p-5 flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  Table {session.tableNumber} · {session.status}
                </div>
                <div className="font-mono text-2xl font-semibold tracking-wider mt-0.5">
                  {session.code}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const url = `${window.location.origin}/?group=${session.code}`;
                    void navigator.clipboard.writeText(url);
                    setCopied(true);
                    window.setTimeout(() => setCopied(false), 1800);
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border text-xs font-medium cursor-pointer"
                  style={{ borderColor: 'var(--border)' }}
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>{copied ? (lang === 'fr' ? 'Lien copié' : 'Copied') : lang === 'fr' ? 'Partager' : 'Share'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveCode('');
                    setSession(null);
                  }}
                  className="px-3.5 py-2 rounded-lg text-xs font-medium cursor-pointer"
                  style={{ color: 'var(--text-muted)' }}
                >
                  {lang === 'fr' ? 'Quitter' : 'Leave'}
                </button>
              </div>
            </div>

            <h2 className="font-display text-2xl font-bold uppercase">
              {lang === 'fr' ? 'Ajouter à votre addition' : 'Add to your share'}
            </h2>
            <div className="grid sm:grid-cols-2 gap-3">
              {menuItems
                .filter((m) => m.available && !m.isCustomizable)
                .slice(0, 10)
                .map((dish) => (
                  <div
                    key={dish.id}
                    className="themed-card p-4 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-semibold truncate">
                        {lang === 'fr' ? dish.nameFr : dish.nameEn}
                      </div>
                      <div className="text-xs tabular-nums" style={{ color: 'var(--text-muted)' }}>
                        {formatTnd(dish.priceTnd)}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={busy || session.status !== 'open'}
                      onClick={() => void handleAddItem(dish)}
                      className="p-2 rounded-lg border cursor-pointer disabled:opacity-40"
                      style={{ borderColor: 'var(--accent)', color: 'var(--accent)' }}
                      aria-label={`Add ${dish.nameEn}`}
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                ))}
            </div>
          </div>

          {/* Per-guest bill breakdown & table total */}
          <div className="lg:col-span-5 themed-card p-6 space-y-5 lg:sticky lg:top-20">
            <h2 className="font-display text-2xl font-bold uppercase">
              {lang === 'fr' ? 'Addition de la table' : 'Table bill'}
            </h2>

            {byMember.length === 0 ? (
              <p className="text-sm py-6 text-center" style={{ color: 'var(--text-muted)' }}>
                {lang === 'fr'
                  ? 'Aucun article ajouté pour le moment.'
                  : 'No items added to this table yet.'}
              </p>
            ) : (
              <div className="space-y-4">
                {byMember.map((member) => (
                  <div
                    key={member.id}
                    className="pb-4 border-b space-y-2"
                    style={{ borderColor: 'var(--border)' }}
                  >
                    <div className="flex items-center justify-between text-sm font-semibold">
                      <span>{member.name}</span>
                      <span className="tabular-nums">{formatTnd(member.total)}</span>
                    </div>
                    {member.items.map((item) => (
                      <div
                        key={item.itemId}
                        className="flex items-center justify-between text-xs"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        <span>
                          {item.quantity}× {item.name}
                        </span>
                        <div className="flex items-center gap-2">
                          <span className="tabular-nums">{formatTnd(item.unitPriceTnd)}</span>
                          {session.status === 'open' && item.memberId === user.uid && (
                            <button
                              type="button"
                              onClick={() => void handleRemoveItem(item.itemId)}
                              className="hover:text-red-400 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            )}

            <div className="flex items-center justify-between text-lg font-bold pt-1">
              <span>{lang === 'fr' ? 'Total table' : 'Table total'}</span>
              <span className="tabular-nums" style={{ color: 'var(--accent)' }}>
                {formatTnd(session.totalTnd)}
              </span>
            </div>

            {session.status === 'open' && session.hostId === user.uid && (
              <input
                type="tel"
                value={hostPhone}
                onChange={(e) => setHostPhone(e.target.value)}
                aria-label={lang === 'fr' ? 'Téléphone de l’hôte' : 'Host phone'}
                placeholder={lang === 'fr' ? 'Téléphone de l’hôte (+216 …)' : 'Host phone (+216 …)'}
                className="w-full px-3.5 py-2.5 rounded-lg border text-sm"
                style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }}
              />
            )}
            {session.status === 'open' && session.hostId === user.uid && (
              <button
                type="button"
                disabled={busy || session.items.length === 0}
                onClick={handleConfirmGroupOrder}
                className="themed-btn-accent w-full py-3 rounded-xl text-sm font-semibold flex items-center justify-center gap-2 disabled:opacity-45 cursor-pointer"
              >
                <Send className="w-4 h-4" />
                <span>
                  {lang === 'fr'
                    ? 'Envoyer la commande collective'
                    : 'Send group order to kitchen'}
                </span>
              </button>
            )}
          </div>
        </div>
      )}

      {error && <p className="text-sm text-red-400">{error}</p>}
    </section>
  );
}
