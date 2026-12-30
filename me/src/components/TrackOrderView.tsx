import { Check, Loader2, Search } from 'lucide-react';
import { useEffect, useState } from 'react';
import { formatTnd, ORDER_STATUS_LABELS, SERVICE_MODE_LABELS } from '../data/translations';
import { lookupOrderTracking } from '../lib/businessService';
import type { Language, OrderStatus, OrderTrackingRecord } from '../types/hospitality';

interface TrackOrderViewProps {
  lang: Language;
  initialCode?: string;
}

const PROGRESS_STEPS: OrderStatus[] = ['new', 'accepted', 'preparing', 'ready', 'served', 'paid'];

export function TrackOrderView({ lang, initialCode = '' }: TrackOrderViewProps) {
  const [codeInput, setCodeInput] = useState(initialCode);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [record, setRecord] = useState<OrderTrackingRecord | null>(null);
  const [error, setError] = useState('');

  const runLookup = async (rawCode: string) => {
    const clean = rawCode.trim().toUpperCase();
    if (!clean) return;
    setError('');
    setLoading(true);
    setSearched(true);
    try {
      if (!/^ORD-[A-Z0-9]{6}$/.test(clean)) {
        setRecord(null);
        setError('Format : ORD-XXXXXX');
        return;
      }
      setRecord(await lookupOrderTracking(clean));
    } catch {
      setError(lang === 'fr' ? 'Erreur de lecture.' : 'Could not fetch order.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialCode) {
      setCodeInput(initialCode);
      void runLookup(initialCode);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialCode]);

  const normalizedIdx = (status: OrderStatus) => {
    if (status === 'pending') return 0;
    if (status === 'completed') return 5;
    return PROGRESS_STEPS.indexOf(status);
  };

  const currentIdx = record ? normalizedIdx(record.status) : -1;

  return (
    <section className="max-w-3xl mx-auto px-5 sm:px-8 py-16 space-y-8">
      <div>
        <p className="text-xs font-medium mb-1" style={{ color: 'var(--text-muted)' }}>
          Live KDS Tracker
        </p>
        <h1 className="font-display text-4xl sm:text-5xl font-bold uppercase mb-2">
          {lang === 'fr' ? 'Suivre une commande' : lang === 'ar' ? 'تتبع طلبك' : 'Track Your Order'}
        </h1>
        <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
          {lang === 'fr' ? 'Saisissez votre code ORD-XXXXXX.' : 'Enter your ORD-XXXXXX confirmation code.'}
        </p>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void runLookup(codeInput);
        }}
        className="flex flex-col sm:flex-row gap-3"
      >
        <div className="relative flex-1">
          <Search className="w-4 h-4 absolute start-3.5 top-3.5 pointer-events-none" style={{ color: 'var(--text-muted)' }} />
          <input
            type="text"
            maxLength={10}
            value={codeInput}
            onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
            placeholder="ORD-XXXXXX"
            className="w-full ps-10 pe-4 py-3 rounded-xl border font-mono text-sm tracking-wider uppercase focus:outline-none"
            style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)', color: 'var(--text)' }}
          />
        </div>
        <button
          type="submit"
          disabled={loading}
          className="themed-btn-accent px-6 py-3 rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
        >
          {loading && <Loader2 className="w-4 h-4 animate-spin" />}
          <span>{lang === 'fr' ? 'Vérifier' : 'Check'}</span>
        </button>
      </form>

      {error && <p className="text-sm text-red-400">{error}</p>}

      {searched && !loading && !record && !error && (
        <div className="themed-card p-8 text-center text-sm" style={{ color: 'var(--text-muted)' }}>
          {lang === 'fr' ? 'Aucune commande trouvée pour ce code.' : 'No order found for this code.'}
        </div>
      )}

      {record && (
        <div className="themed-card p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b" style={{ borderColor: 'var(--border)' }}>
            <div>
              <div className="font-mono text-xl font-semibold">{record.orderCode}</div>
              <div className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
                {SERVICE_MODE_LABELS[lang][record.serviceMode].title} · {record.itemCount} item(s) ·{' '}
                <span className="tabular-nums font-semibold" style={{ color: 'var(--text)' }}>
                  {formatTnd(record.totalTnd)}
                </span>
              </div>
            </div>
            <div className="text-end">
              <div className="text-sm font-bold" style={{ color: 'var(--accent)' }}>
                {ORDER_STATUS_LABELS[lang][record.status]}
              </div>
              {record.status !== 'paid' && record.status !== 'completed' && record.status !== 'cancelled' && (
                <div className="text-xs tabular-nums" style={{ color: 'var(--text-muted)' }}>
                  ~ {record.estimatedMinutes} min
                </div>
              )}
            </div>
          </div>

          {record.status === 'cancelled' ? (
            <p className="text-sm text-red-400">
              {lang === 'fr' ? 'Cette commande a été annulée.' : 'This order was cancelled.'}
            </p>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-6 gap-3">
              {PROGRESS_STEPS.map((step, idx) => {
                const done = currentIdx >= idx;
                return (
                  <div key={step} className="space-y-2">
                    <div
                      className="h-1.5 rounded-full"
                      style={{ backgroundColor: done ? 'var(--accent)' : 'var(--border)' }}
                    />
                    <div className="flex items-center gap-1 text-xs">
                      {done && <Check className="w-3 h-3 shrink-0" style={{ color: 'var(--accent)' }} />}
                      <span style={{ color: done ? 'var(--text)' : 'var(--text-muted)' }}>
                        {ORDER_STATUS_LABELS[lang][step]}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
