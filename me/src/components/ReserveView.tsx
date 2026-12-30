import type { User } from 'firebase/auth';
import { CalendarDays, CheckCircle2, Clock, Loader2, MapPin, Users } from 'lucide-react';
import { useState } from 'react';
import { SEATING_LABELS } from '../data/translations';
import { createReservation } from '../lib/businessService';
import type { Language, SeatingZone } from '../types/hospitality';

interface ReserveViewProps {
  lang: Language;
  user: User | null;
  onSignIn: () => Promise<void>;
  onBooked: () => void;
}

const TIME_SLOTS = [
  '14:00', '15:00', '16:00', '17:00', '18:00',
  '19:00', '19:30', '20:00', '20:30', '21:00',
  '21:30', '22:00', '22:30', '23:00',
];

function getTodayIso(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

export function ReserveView({ lang, user, onSignIn, onBooked }: ReserveViewProps) {
  const [guestName, setGuestName] = useState(user?.displayName ?? '');
  const [guestPhone, setGuestPhone] = useState('');
  const [partySize, setPartySize] = useState(2);
  const [date, setDate] = useState(getTodayIso());
  const [timeSlot, setTimeSlot] = useState('20:00');
  const [seatingZone, setSeatingZone] = useState<SeatingZone>('terrace');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [doneId, setDoneId] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!user) {
      setError(lang === 'fr' ? 'Connectez-vous pour réserver.' : 'Sign in to reserve.');
      return;
    }
    const name = (guestName || user.displayName || '').trim();
    if (!name || guestPhone.trim().length < 6) {
      setError(lang === 'fr' ? 'Nom et téléphone requis.' : 'Name and phone required.');
      return;
    }
    setSubmitting(true);
    try {
      const id = await createReservation({
        ownerId: user.uid,
        guestName: name,
        guestPhone: guestPhone.trim(),
        partySize,
        date,
        timeSlot,
        seatingZone,
        notes,
      });
      setDoneId(id);
    } catch (err) {
      console.error(err);
      setError(lang === 'fr' ? 'Réservation impossible.' : 'Could not save reservation.');
    } finally {
      setSubmitting(false);
    }
  };

  if (doneId) {
    return (
      <section className="max-w-xl mx-auto px-5 sm:px-8 py-20 text-center space-y-5">
        <CheckCircle2 className="w-12 h-12 mx-auto" style={{ color: 'var(--reward)' }} />
        <h1 className="font-display text-4xl font-bold uppercase">
          {lang === 'fr' ? 'Demande enregistrée' : 'Reservation Requested'}
        </h1>
        <p className="text-sm leading-relaxed" style={{ color: 'var(--text-muted)' }}>
          {partySize} · {date} · {timeSlot} · {SEATING_LABELS[lang][seatingZone]}
        </p>
        <div className="flex flex-wrap gap-3 justify-center">
          <button type="button" onClick={onBooked} className="themed-btn-accent px-6 py-3 rounded-xl text-sm font-semibold cursor-pointer">
            {lang === 'fr' ? 'Voir mes réservations' : 'My bookings'}
          </button>
          <button type="button" onClick={() => setDoneId(null)} className="px-6 py-3 rounded-xl border text-sm font-semibold cursor-pointer" style={{ borderColor: 'var(--border)' }}>
            {lang === 'fr' ? 'Autre table' : 'Book another'}
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="max-w-5xl mx-auto px-5 sm:px-8 py-12 sm:py-16 grid lg:grid-cols-12 gap-10 items-start">
      <div className="lg:col-span-5 space-y-5">
        <p className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
          Réservation sur place
        </p>
        <h1 className="font-display text-4xl sm:text-5xl font-bold uppercase">
          {lang === 'fr' ? 'Réserver une table' : lang === 'ar' ? 'حجز طاولة' : 'Reserve a Table'}
        </h1>
        <p className="text-sm leading-relaxed" style={{ color: 'var(--text-muted)' }}>
          {lang === 'fr'
            ? 'Terrasse panoramique vue Corniche, salle intérieure ou espace lounge.'
            : 'Corniche terrace, indoor dining room, or lounge seating.'}
        </p>
        <div className="pt-4 border-t space-y-3 text-sm" style={{ borderColor: 'var(--border)' }}>
          <div className="flex items-center gap-3">
            <Clock className="w-4 h-4 shrink-0" style={{ color: 'var(--accent)' }} />
            <span className="tabular-nums">14:00 – 01:00 · 7j/7</span>
          </div>
          <div className="flex items-center gap-3">
            <MapPin className="w-4 h-4 shrink-0" style={{ color: 'var(--accent)' }} />
            <span>+216 22 288 666</span>
          </div>
          <div className="flex items-center gap-3">
            <Users className="w-4 h-4 shrink-0" style={{ color: 'var(--accent)' }} />
            <span>{lang === 'fr' ? 'Groupes jusqu’à 20 pers.' : 'Groups up to 20 guests'}</span>
          </div>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="lg:col-span-7 themed-card p-6 sm:p-8 space-y-5">
        {!user && (
          <button
            type="button"
            onClick={onSignIn}
            className="w-full py-2.5 rounded-lg text-xs font-semibold cursor-pointer"
            style={{ backgroundColor: 'var(--text)', color: 'var(--bg)' }}
          >
            {lang === 'fr' ? 'Connexion Google requise' : 'Sign in with Google'}
          </button>
        )}

        <div className="grid grid-cols-3 gap-2">
          {(['terrace', 'interior', 'lounge'] as SeatingZone[]).map((zone) => {
            const active = seatingZone === zone;
            return (
              <button
                key={zone}
                type="button"
                onClick={() => setSeatingZone(zone)}
                className="py-2.5 px-2 rounded-lg border text-xs font-semibold cursor-pointer"
                style={{
                  backgroundColor: active ? 'var(--accent)' : 'var(--bg)',
                  color: active ? 'var(--accent-ink)' : 'var(--text)',
                  borderColor: active ? 'var(--accent)' : 'var(--border)',
                }}
              >
                {SEATING_LABELS[lang][zone]}
              </button>
            );
          })}
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div className="relative">
            <CalendarDays className="w-4 h-4 absolute start-3 top-3 pointer-events-none" style={{ color: 'var(--text-muted)' }} />
            <input
              type="date"
              required
              min={getTodayIso()}
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full ps-9 pe-3 py-2.5 rounded-lg border text-sm tabular-nums"
              style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }}
            />
          </div>
          <select
            value={partySize}
            onChange={(e) => setPartySize(Number(e.target.value))}
            className="w-full px-3 py-2.5 rounded-lg border text-sm tabular-nums"
            style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }}
          >
            {Array.from({ length: 12 }, (_, i) => i + 1).map((n) => (
              <option key={n} value={n}>{n} {lang === 'fr' ? 'pers.' : 'guests'}</option>
            ))}
            <option value={15}>15 {lang === 'fr' ? 'pers.' : 'guests'}</option>
            <option value={20}>20 {lang === 'fr' ? 'pers.' : 'guests'}</option>
          </select>
        </div>

        <div className="flex flex-wrap gap-2">
          {TIME_SLOTS.map((slot) => (
            <button
              key={slot}
              type="button"
              onClick={() => setTimeSlot(slot)}
              className="px-3 py-1.5 rounded-md border text-xs font-semibold tabular-nums cursor-pointer"
              style={{
                backgroundColor: timeSlot === slot ? 'var(--text)' : 'var(--bg)',
                color: timeSlot === slot ? 'var(--bg)' : 'var(--text)',
                borderColor: timeSlot === slot ? 'var(--text)' : 'var(--border)',
              }}
            >
              {slot}
            </button>
          ))}
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <input value={guestName || user?.displayName || ''} onChange={(e) => setGuestName(e.target.value)} required placeholder={lang === 'fr' ? 'Nom' : 'Name'} className="w-full px-3.5 py-2.5 rounded-lg border text-sm" style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }} />
          <input value={guestPhone} onChange={(e) => setGuestPhone(e.target.value)} required placeholder="+216 ..." className="w-full px-3.5 py-2.5 rounded-lg border text-sm" style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }} />
        </div>

        <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder={lang === 'fr' ? 'Demande particulière' : 'Special request'} className="w-full px-3.5 py-2.5 rounded-lg border text-sm resize-none" style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)', color: 'var(--text)' }} />

        {error && <p className="text-xs text-red-400">{error}</p>}

        <button type="submit" disabled={submitting || !user} className="themed-btn-accent w-full py-3 rounded-xl text-sm font-semibold disabled:opacity-45 flex items-center justify-center gap-2 cursor-pointer">
          {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
          <span>{lang === 'fr' ? 'Confirmer' : 'Request table'}</span>
        </button>
      </form>
    </section>
  );
}
