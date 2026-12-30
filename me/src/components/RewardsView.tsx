import type { User } from 'firebase/auth';
import { Award, Copy, Loader2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { getProductMeta, LOYALTY_TIERS } from '../data/seedCatalog';
import { formatTnd } from '../data/translations';
import { fetchOrInitLoyaltyAccount } from '../lib/businessService';
import type { Language, LoyaltyAccountRecord, MenuItem } from '../types/hospitality';

interface RewardsViewProps {
  lang: Language;
  user: User | null;
  doublePointsActive: boolean;
  menuItems: MenuItem[];
  onSignIn: () => Promise<void>;
}

export function RewardsView({
  lang,
  user,
  doublePointsActive,
  menuItems,
  onSignIn,
}: RewardsViewProps) {
  const [account, setAccount] = useState<LoyaltyAccountRecord | null>(null);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!user) {
      setAccount(null);
      return;
    }
    setLoading(true);
    void fetchOrInitLoyaltyAccount(user.uid)
      .then(setAccount)
      .finally(() => setLoading(false));
  }, [user]);

  const currentTierIdx = account
    ? LOYALTY_TIERS.findIndex((t) => t.tier === account.tier)
    : 0;
  const nextTier = LOYALTY_TIERS[Math.min(currentTierIdx + 1, LOYALTY_TIERS.length - 1)];
  const currentTierInfo = LOYALTY_TIERS[Math.max(0, currentTierIdx)];
  const progressPct =
    account && nextTier.minPoints > 0
      ? Math.min(100, Math.round((account.lifetimePoints / nextTier.minPoints) * 100))
      : 0;

  return (
    <section className="max-w-5xl mx-auto px-5 sm:px-8 py-12 space-y-12">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium mb-1" style={{ color: 'var(--text-muted)' }}>
            {doublePointsActive
              ? lang === 'fr'
                ? 'Campagne active : Points doublés ×2'
                : 'Active campaign: Double points ×2'
              : lang === 'fr'
                ? '1 DT dépensé = 1 point · 10 points = 1 DT'
                : '1 DT spent = 1 point · 10 points = 1 DT'}
          </p>
          <h1 className="font-display text-4xl sm:text-5xl font-bold uppercase">
            {lang === 'fr' ? 'Carte Membre & Fidélité' : lang === 'ar' ? 'بطاقة الولاء والمكافآت' : 'Loyalty & Rewards'}
          </h1>
        </div>
      </div>

      {/* Member Card */}
      <div
        className="rounded-2xl border p-7 sm:p-9 grid md:grid-cols-12 gap-8 items-center"
        style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
      >
        <div className="md:col-span-7 space-y-4">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--reward)' }}>
            <Award className="w-4 h-4" />
            <span>{currentTierInfo.label} Member</span>
          </div>

          {!user ? (
            <>
              <h2 className="font-display text-3xl font-bold uppercase">
                {lang === 'fr' ? 'Cumulez à chaque visite' : 'Earn points on every visit'}
              </h2>
              <p className="text-sm leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                {lang === 'fr'
                  ? 'Activez votre carte digitale Classic pour gagner des points sur vos commandes.'
                  : 'Activate your digital Classic card to earn points on your orders.'}
              </p>
              <button
                type="button"
                onClick={onSignIn}
                className="themed-btn-accent px-6 py-3 rounded-xl text-sm font-semibold cursor-pointer"
              >
                {lang === 'fr' ? 'Activer ma carte avec Google' : 'Activate card with Google'}
              </button>
            </>
          ) : loading ? (
            <div className="flex items-center gap-2 text-sm" style={{ color: 'var(--text-muted)' }}>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Loading wallet...</span>
            </div>
          ) : account ? (
            <>
              <div className="flex items-baseline gap-3">
                <span className="font-display text-6xl font-bold tabular-nums" style={{ color: 'var(--reward)' }}>
                  {account.points}
                </span>
                <span className="text-sm font-medium" style={{ color: 'var(--text-muted)' }}>
                  pts · ≈ {formatTnd(account.points / 10)}
                </span>
              </div>

              <div className="space-y-1.5 max-w-md">
                <div className="flex justify-between text-xs" style={{ color: 'var(--text-muted)' }}>
                  <span>{currentTierInfo.label}</span>
                  <span>
                    {nextTier.tier !== account.tier
                      ? `${account.lifetimePoints} / ${nextTier.minPoints} → ${nextTier.label}`
                      : 'Elite max tier'}
                  </span>
                </div>
                <div className="h-2 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--bg)' }}>
                  <div
                    className="h-full rounded-full transition-all"
                    style={{ width: `${progressPct}%`, backgroundColor: 'var(--reward)' }}
                  />
                </div>
              </div>

              <div className="pt-2 flex flex-wrap items-center gap-3">
                <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  {lang === 'fr' ? 'Code parrainage :' : 'Referral code:'}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard.writeText(account.referralCode);
                    setCopied(true);
                    window.setTimeout(() => setCopied(false), 1800);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md border font-mono text-xs font-medium cursor-pointer"
                  style={{ borderColor: 'var(--border)' }}
                >
                  <span>{account.referralCode}</span>
                  <Copy className="w-3 h-3" />
                  {copied && <span style={{ color: 'var(--reward)' }}>OK</span>}
                </button>
              </div>
            </>
          ) : null}
        </div>

        {/* Tier Rates Table */}
        <div className="md:col-span-5">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b text-xs" style={{ borderColor: 'var(--border)', color: 'var(--text-muted)' }}>
                <th className="py-2 text-start font-medium">{lang === 'fr' ? 'Carte' : 'Tier'}</th>
                <th className="py-2 text-start font-medium">{lang === 'fr' ? 'Taux' : 'Rate'}</th>
              </tr>
            </thead>
            <tbody className="divide-y" style={{ borderColor: 'var(--border)' }}>
              {LOYALTY_TIERS.map((t) => {
                const isCurrent = account?.tier === t.tier;
                return (
                  <tr
                    key={t.tier}
                    style={{
                      borderColor: 'var(--border)',
                      color: isCurrent ? 'var(--reward)' : 'var(--text)',
                    }}
                  >
                    <td className="py-2.5 font-semibold">{t.label}</td>
                    <td className="py-2.5 tabular-nums">{t.rateLabel}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Points catalog preview */}
      <div className="space-y-5">
        <h2 className="font-display text-3xl font-bold uppercase">
          {lang === 'fr' ? 'Produits éligibles aux points' : 'Redeemable products'}
        </h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {menuItems.slice(0, 6).map((item) => {
            const meta = getProductMeta(item.id);
            return (
              <div key={item.id} className="themed-card p-5 flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <div className="text-sm font-semibold truncate">
                    {lang === 'fr' ? item.nameFr : item.nameEn}
                  </div>
                  <div className="text-xs tabular-nums mt-0.5" style={{ color: 'var(--text-muted)' }}>
                    {formatTnd(item.priceTnd)}
                  </div>
                </div>
                <span className="font-mono text-sm font-semibold tabular-nums shrink-0" style={{ color: 'var(--reward)' }}>
                  {meta.pointsCost} pts
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
