import { Menu, ShoppingBag, X } from 'lucide-react';
import { useState } from 'react';
import type { AppView, Language } from '../types/hospitality';

interface HeaderProps {
  brandName: string;
  view: AppView;
  lang: Language;
  bagCount: number;
  isAdmin: boolean;
  modules: {
    tableReservation: boolean;
    loyalty: boolean;
    groupOrder: boolean;
  };
  onNavigate: (view: AppView, scrollToMenu?: boolean) => void;
  onOpenCart: () => void;
}

export function Header({
  brandName,
  view,
  lang,
  bagCount,
  isAdmin,
  modules,
  onNavigate,
  onOpenCart,
}: HeaderProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems: { id: AppView; label: string; scrollToMenu?: boolean }[] = [
    { id: 'home', label: lang === 'ar' ? 'القائمة' : 'Menu', scrollToMenu: true },
    ...(modules.groupOrder ? [{ id: 'group' as AppView, label: lang === 'fr' ? 'Groupe' : lang === 'ar' ? 'جماعي' : 'Group' }] : []),
    ...(modules.loyalty ? [{ id: 'rewards' as AppView, label: lang === 'fr' ? 'Fidélité' : lang === 'ar' ? 'النقاط' : 'Rewards' }] : []),
    ...(modules.tableReservation ? [{ id: 'reserve' as AppView, label: lang === 'fr' ? 'Réserver' : lang === 'ar' ? 'حجز' : 'Reserve' }] : []),
    {
      id: isAdmin ? 'admin' : 'account',
      label: isAdmin ? 'Admin' : lang === 'fr' ? 'Compte' : lang === 'ar' ? 'حسابي' : 'Account',
    },
  ];

  const handleNav = (item: { id: AppView; scrollToMenu?: boolean }) => {
    setMobileOpen(false);
    onNavigate(item.id, item.scrollToMenu);
  };

  return (
    <header
      className="sticky top-0 z-40 backdrop-blur-md border-b"
      style={{
        backgroundColor: 'color-mix(in srgb, var(--bg) 92%, transparent)',
        borderColor: 'var(--border)',
      }}
    >
      <div className="max-w-7xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-3 md:gap-8">
        {/* Zone 1: Single-line brand wordmark */}
        <button
          type="button"
          onClick={() => handleNav({ id: 'home' })}
          className="font-display text-xl sm:text-2xl font-bold uppercase tracking-wide truncate min-w-0 cursor-pointer"
          style={{ color: 'var(--text)' }}
        >
          {brandName}
        </button>

        {/* Zone 2: 5 concise single-line nav links */}
        <nav className="hidden md:flex items-center gap-7 text-sm font-medium" aria-label="Main navigation">
          {navItems.map((item) => {
            const active = view === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item)}
                className="relative py-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                style={{ color: active ? 'var(--text)' : 'var(--text-muted)' }}
              >
                {item.label}
                {active && (
                  <span
                    className="absolute left-0 right-0 -bottom-0.5 h-0.5 rounded-full"
                    style={{ backgroundColor: 'var(--accent)' }}
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single primary action button */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenCart}
            className="themed-btn-accent inline-flex items-center gap-2 px-3 sm:px-4 py-2 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ShoppingBag className="w-4 h-4" />
            <span>{lang === 'fr' ? 'Panier' : lang === 'ar' ? 'السلة' : 'Bag'}</span>
            {bagCount > 0 && <span className="font-mono text-xs tabular-nums">({bagCount})</span>}
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="md:hidden p-2 rounded-lg"
            style={{ color: 'var(--text)' }}
            aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <nav
          className="md:hidden border-t px-5 py-3 flex flex-col gap-1"
          style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--border)' }}
        >
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNav(item)}
              className="text-left py-2.5 px-3 rounded-lg text-sm font-medium transition-colors"
              style={{
                backgroundColor: view === item.id ? 'var(--surface)' : 'transparent',
                color: view === item.id ? 'var(--text)' : 'var(--text-muted)',
              }}
            >
              {item.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              onNavigate('reserve');
            }}
            className="text-left py-2.5 px-3 rounded-lg text-sm font-medium"
            style={{ color: 'var(--text-muted)' }}
          >
            {lang === 'fr' ? 'Réserver une table' : lang === 'ar' ? 'حجز طاولة' : 'Reserve a table'}
          </button>
          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              onNavigate('track');
            }}
            className="text-left py-2.5 px-3 rounded-lg text-sm font-medium"
            style={{ color: 'var(--text-muted)' }}
          >
            {lang === 'fr' ? 'Suivre une commande' : lang === 'ar' ? 'تتبع الطلب' : 'Track order'}
          </button>
          {isAdmin && (
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                onNavigate('account');
              }}
              className="text-left py-2.5 px-3 rounded-lg text-sm font-medium"
              style={{ color: 'var(--text-muted)' }}
            >
              {lang === 'fr' ? 'Mon compte' : lang === 'ar' ? 'حسابي' : 'My Account'}
            </button>
          )}
        </nav>
      )}
    </header>
  );
}
