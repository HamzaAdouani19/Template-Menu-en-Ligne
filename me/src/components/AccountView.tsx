import type { User } from 'firebase/auth';
import { Loader2, LogOut } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import {
  formatTnd,
  ORDER_STATUS_LABELS,
  RESERVATION_STATUS_LABELS,
  SEATING_LABELS,
  SERVICE_MODE_LABELS,
} from '../data/translations';
import {
  cancelOwnOrder,
  cancelOwnReservation,
  fetchUserOrders,
  fetchUserReservations,
} from '../lib/businessService';
import type { Language, OrderRecord, ReservationRecord } from '../types/hospitality';

interface AccountViewProps {
  lang: Language;
  user: User | null;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onTrackCode: (code: string) => void;
}

export function AccountView({ lang, user, onSignIn, onSignOut, onTrackCode }: AccountViewProps) {
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [reservations, setReservations] = useState<ReservationRecord[]>([]);
  const [loading, setLoading] = useState(false);

  const loadData = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const [ordList, resList] = await Promise.all([
        fetchUserOrders(user.uid),
        fetchUserReservations(user.uid),
      ]);
      setOrders(ordList);
      setReservations(resList);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  if (!user) {
    return (
      <section className="max-w-lg mx-auto px-5 sm:px-8 py-24 text-center space-y-5">
        <h1 className="font-display text-4xl font-bold uppercase">
          {lang === 'fr' ? 'Mon compte client' : lang === 'ar' ? 'حسابي' : 'Customer Account'}
        </h1>
        <p className="text-sm leading-relaxed" style={{ color: 'var(--text-muted)' }}>
          {lang === 'fr'
            ? 'Retrouvez votre historique de commandes, vos favoris et vos réservations.'
            : 'View your order history, live tracking links, and table bookings.'}
        </p>
        <button type="button" onClick={onSignIn} className="themed-btn-accent px-6 py-3 rounded-xl text-sm font-semibold cursor-pointer">
          {lang === 'fr' ? 'Continuer avec Google' : 'Continue with Google'}
        </button>
      </section>
    );
  }

  return (
    <section className="max-w-5xl mx-auto px-5 sm:px-8 py-12 space-y-12">
      <div className="flex flex-wrap items-end justify-between gap-4 pb-6 border-b" style={{ borderColor: 'var(--border)' }}>
        <div>
          <p className="text-xs mb-1" style={{ color: 'var(--text-muted)' }}>{user.email}</p>
          <h1 className="font-display text-4xl font-bold uppercase">{user.displayName || 'Guest'}</h1>
        </div>
        <button
          type="button"
          onClick={onSignOut}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border text-xs font-semibold cursor-pointer"
          style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>{lang === 'fr' ? 'Déconnexion' : 'Sign out'}</span>
        </button>
      </div>

      {loading ? (
        <div className="flex items-center gap-2 text-sm" style={{ color: 'var(--text-muted)' }}>
          <Loader2 className="w-4 h-4 animate-spin" />
          <span>Loading...</span>
        </div>
      ) : (
        <>
          <div className="space-y-4">
            <h2 className="font-display text-2xl font-bold uppercase">
              {lang === 'fr' ? 'Commandes récentes' : 'Recent Orders'}
            </h2>
            {orders.length === 0 ? (
              <p className="text-sm py-6 border-y" style={{ borderColor: 'var(--border)', color: 'var(--text-muted)' }}>
                {lang === 'fr' ? 'Aucune commande.' : 'No orders yet.'}
              </p>
            ) : (
              <div className="themed-card divide-y overflow-hidden" style={{ borderColor: 'var(--border)' }}>
                {orders.map((ord) => (
                  <div key={ord.id} className="p-4 flex flex-wrap items-center justify-between gap-4" style={{ borderColor: 'var(--border)' }}>
                    <div className="space-y-1">
                      <div className="text-sm flex flex-wrap items-center gap-2">
                        <span className="font-mono font-semibold">{ord.orderCode}</span>
                        <span style={{ color: 'var(--text-muted)' }}>· {SERVICE_MODE_LABELS[lang][ord.serviceMode].title} ·</span>
                        <span className="font-semibold" style={{ color: 'var(--accent)' }}>{ORDER_STATUS_LABELS[lang][ord.status]}</span>
                      </div>
                      <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                        {ord.items.map((i) => `${i.quantity}× ${i.name}`).join(', ')}
                      </p>
                    </div>
                    <div className="flex items-center gap-4">
                      <span className="text-sm font-semibold tabular-nums">{formatTnd(ord.totalTnd)}</span>
                      <button type="button" onClick={() => onTrackCode(ord.orderCode)} className="text-xs font-semibold underline cursor-pointer" style={{ color: 'var(--accent)' }}>
                        {lang === 'fr' ? 'Suivre' : 'Track'}
                      </button>
                      {(ord.status === 'pending' || ord.status === 'new') && (
                        <button
                          type="button"
                          onClick={async () => {
                            await cancelOwnOrder(ord.id, ord.orderCode);
                            await loadData();
                          }}
                          className="text-xs text-red-400 hover:underline cursor-pointer"
                        >
                          {lang === 'fr' ? 'Annuler' : 'Cancel'}
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-4">
            <h2 className="font-display text-2xl font-bold uppercase">
              {lang === 'fr' ? 'Réservations de table' : 'Table Reservations'}
            </h2>
            {reservations.length === 0 ? (
              <p className="text-sm py-6 border-y" style={{ borderColor: 'var(--border)', color: 'var(--text-muted)' }}>
                {lang === 'fr' ? 'Aucune réservation.' : 'No reservations yet.'}
              </p>
            ) : (
              <div className="themed-card divide-y overflow-hidden" style={{ borderColor: 'var(--border)' }}>
                {reservations.map((res) => (
                  <div key={res.id} className="p-4 flex flex-wrap items-center justify-between gap-4" style={{ borderColor: 'var(--border)' }}>
                    <div className="text-sm">
                      <span className="font-semibold tabular-nums">{res.date} · {res.timeSlot}</span>
                      <span style={{ color: 'var(--text-muted)' }}> · {SEATING_LABELS[lang][res.seatingZone]} · {res.partySize} pers. · </span>
                      <span className="font-semibold" style={{ color: 'var(--accent)' }}>{RESERVATION_STATUS_LABELS[lang][res.status]}</span>
                    </div>
                    {(res.status === 'pending' || res.status === 'confirmed') && (
                      <button
                        type="button"
                        onClick={async () => {
                          await cancelOwnReservation(res.id);
                          await loadData();
                        }}
                        className="text-xs text-red-400 hover:underline cursor-pointer"
                      >
                        {lang === 'fr' ? 'Annuler' : 'Cancel'}
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </section>
  );
}
