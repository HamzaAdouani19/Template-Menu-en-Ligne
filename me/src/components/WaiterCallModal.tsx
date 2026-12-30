import type { User } from 'firebase/auth';
import { Bell, CheckCircle2, Loader2, X } from 'lucide-react';
import { useState } from 'react';
import { SERVICE_REQUEST_LABELS } from '../data/translations';
import { createServiceRequest } from '../lib/businessService';
import type { Language, ServiceRequestType } from '../types/hospitality';

interface WaiterCallModalProps {
  open: boolean;
  lang: Language;
  user: User | null;
  defaultTable: string;
  onClose: () => void;
  onSignIn: () => Promise<void>;
}

const REQUEST_TYPES: ServiceRequestType[] = ['waiter', 'bill', 'assistance', 'cleaning'];

export function WaiterCallModal({
  open,
  lang,
  user,
  defaultTable,
  onClose,
  onSignIn,
}: WaiterCallModalProps) {
  const [tableNumber, setTableNumber] = useState(defaultTable || 'T01');
  const [requestType, setRequestType] = useState<ServiceRequestType>('waiter');
  const [note, setNote] = useState('');
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');

  if (!open) return null;

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const lastKey = 'business_template_last_waiter_call_ts';
    const lastTs = Number(localStorage.getItem(lastKey) || '0');
    if (Date.now() - lastTs < 60_000) {
      setError(
        lang === 'fr'
          ? 'Veuillez patienter quelques secondes avant un nouvel appel.'
          : 'Please wait a moment before sending another request.',
      );
      return;
    }

    if (!user) {
      setError(lang === 'fr' ? 'Connectez-vous pour alerter un serveur.' : 'Sign in to alert staff.');
      return;
    }

    setSending(true);
    try {
      await createServiceRequest({
        ownerId: user.uid,
        tableNumber: tableNumber.trim() || 'T01',
        requestType,
        note,
      });
      localStorage.setItem(lastKey, String(Date.now()));
      setSent(true);
      setNote('');
    } catch (err) {
      console.error(err);
      setError(lang === 'fr' ? 'Envoi impossible pour le moment.' : 'Unable to send right now.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
    >
      <div
        className="w-full max-w-md rounded-2xl border p-6 space-y-5"
        style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Bell className="w-4 h-4" style={{ color: 'var(--accent)' }} />
            <h2 className="font-display text-2xl font-bold uppercase">
              {lang === 'fr' ? 'Assistance à table' : lang === 'ar' ? 'خدمة الطاولة' : 'Table Assistance'}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => {
              setSent(false);
              setError('');
              onClose();
            }}
            className="p-1.5 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {sent ? (
          <div className="py-6 text-center space-y-3">
            <CheckCircle2 className="w-10 h-10 mx-auto" style={{ color: 'var(--reward)' }} />
            <p className="text-sm font-medium">
              {lang === 'fr'
                ? `Demande envoyée pour la table ${tableNumber}. Notre équipe arrive.`
                : `Alert sent for table ${tableNumber}. Our team is on the way.`}
            </p>
            <button
              type="button"
              onClick={() => {
                setSent(false);
                onClose();
              }}
              className="themed-btn-accent px-5 py-2.5 rounded-lg text-xs font-semibold cursor-pointer"
            >
              OK
            </button>
          </div>
        ) : (
          <form onSubmit={handleSend} className="space-y-4">
            {!user && (
              <div className="p-3 rounded-lg border flex items-center justify-between gap-2" style={{ borderColor: 'var(--border)' }}>
                <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  {lang === 'fr' ? 'Connexion requise' : 'Sign-in required'}
                </span>
                <button
                  type="button"
                  onClick={onSignIn}
                  className="px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer"
                  style={{ backgroundColor: 'var(--text)', color: 'var(--bg)' }}
                >
                  Google
                </button>
              </div>
            )}

            <div>
              <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--text-muted)' }}>
                {lang === 'fr' ? 'Table' : 'Table'}
              </label>
              <input
                type="text"
                required
                value={tableNumber}
                onChange={(e) => setTableNumber(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border text-sm focus:outline-none"
                style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }}
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              {REQUEST_TYPES.map((type) => {
                const active = requestType === type;
                return (
                  <button
                    key={type}
                    type="button"
                    onClick={() => setRequestType(type)}
                    className="py-2.5 px-3 rounded-lg border text-xs font-semibold cursor-pointer transition-colors"
                    style={{
                      backgroundColor: active ? 'var(--accent)' : 'var(--bg)',
                      color: active ? 'var(--accent-ink)' : 'var(--text)',
                      borderColor: active ? 'var(--accent)' : 'var(--border)',
                    }}
                  >
                    {SERVICE_REQUEST_LABELS[lang][type]}
                  </button>
                );
              })}
            </div>

            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={lang === 'fr' ? 'Précision (ex. eau plate, serviettes...)' : 'Note (optional)'}
              className="w-full px-3.5 py-2.5 rounded-lg border text-sm focus:outline-none"
              style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }}
            />

            {error && <p className="text-xs text-red-400">{error}</p>}

            <button
              type="submit"
              disabled={sending || !user}
              className="themed-btn-accent w-full py-2.5 rounded-lg text-sm font-semibold flex items-center justify-center gap-2 disabled:opacity-45 cursor-pointer"
            >
              {sending && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{lang === 'fr' ? 'Envoyer l’alerte' : lang === 'ar' ? 'إرسال الطلب' : 'Send alert'}</span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
