import { FirebaseError } from 'firebase/app';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  Copy,
  Heart,
  Plus,
  Search,
  Share2,
  SlidersHorizontal,
  Sun,
  Moon,
  Users,
  Wifi,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AccountView } from './components/AccountView';
import { AdminDashboardView } from './components/AdminDashboardView';
import { BowlBuilderModal } from './components/BowlBuilderModal';
import { CartDrawer } from './components/CartDrawer';
import { ErrorBoundary } from './components/ErrorBoundary';
import { GroupOrderView } from './components/GroupOrderView';
import { Header } from './components/Header';
import { ReserveView } from './components/ReserveView';
import { RewardsView } from './components/RewardsView';
import { TrackOrderView } from './components/TrackOrderView';
import { WaiterCallModal } from './components/WaiterCallModal';
import { getProductMeta, IMAGE_ASSETS, SEED_MENU_ITEMS } from './data/seedCatalog';
import {
  ALLERGEN_LABELS,
  CATEGORY_LABELS,
  DIETARY_LABELS,
  formatTnd,
  SERVICE_MODE_LABELS,
} from './data/translations';
import { BUSINESS } from './data/business';
import {
  checkIsAdminRecord,
  DEFAULT_SITE_CONFIG,
  fetchMenuCatalog,
  fetchSiteConfig,
} from './lib/businessService';
import { MAX_LINE_QTY, MAX_ORDER_LINES } from './lib/orderPricing';
import { ADMIN_EMAIL, auth, googleProvider } from './lib/firebase';
import type {
  AllergenKey,
  AppView,
  CartItem,
  DietaryTag,
  Language,
  MenuCategory,
  MenuItem,
  ServiceMode,
  SiteConfigRecord,
} from './types/hospitality';

const CART_STORAGE_KEY = 'business_template_bag_v1';
const FAV_STORAGE_KEY = 'business_template_favs_v1';
const LANG_STORAGE_KEY = 'business_template_lang_v1';

const DIETARY_KEYS: DietaryTag[] = ['vegetarian', 'vegan', 'gluten_free'];
const ALLERGEN_KEYS: AllergenKey[] = ['dairy', 'eggs', 'nuts', 'gluten', 'fish'];

function DishImage({ imageKey, alt }: { imageKey: string; alt: string }) {
  const [failed, setFailed] = useState(false);
  const src = IMAGE_ASSETS[imageKey];

  if (!src || failed) {
    return (
      <div
        className="w-full h-full flex items-center justify-center px-6 text-center"
        style={{ backgroundColor: 'var(--surface-alt)' }}
      >
        <span className="font-display text-xl uppercase font-bold" style={{ color: 'var(--text-muted)' }}>
          {alt}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
    />
  );
}

export default function App() {
  const [lang, setLang] = useState<Language>(() => {
    const saved = localStorage.getItem(LANG_STORAGE_KEY);
    return saved === 'en' || saved === 'ar' || saved === 'fr' ? saved : 'fr';
  });
  const [view, setView] = useState<AppView>('home');
  const [serviceMode, setServiceMode] = useState<ServiceMode>('dine_in');
  const [tableNumber, setTableNumber] = useState('');
  const [initialGroupCode, setInitialGroupCode] = useState('');
  const [activeCategory, setActiveCategory] = useState<'all' | MenuCategory>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [dietaryFilters, setDietaryFilters] = useState<DietaryTag[]>([]);
  const [avoidAllergens, setAvoidAllergens] = useState<AllergenKey[]>([]);
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [favorites, setFavorites] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(FAV_STORAGE_KEY);
      return saved ? (JSON.parse(saved) as string[]) : [];
    } catch {
      return [];
    }
  });

  const [siteConfig, setSiteConfig] = useState<SiteConfigRecord>(DEFAULT_SITE_CONFIG);
  const [localLightOverride, setLocalLightOverride] = useState(false);
  const [isOffline, setIsOffline] = useState(!navigator.onLine);

  const [user, setUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [menuItems, setMenuItems] = useState<MenuItem[]>(SEED_MENU_ITEMS);
  const [fromFirestore, setFromFirestore] = useState(false);

  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const saved = localStorage.getItem(CART_STORAGE_KEY);
      return saved ? (JSON.parse(saved) as CartItem[]) : [];
    } catch {
      return [];
    }
  });
  const [cartOpen, setCartOpen] = useState(false);
  const [waiterOpen, setWaiterOpen] = useState(false);
  const [builderItem, setBuilderItem] = useState<MenuItem | null>(null);
  const [trackedCode, setTrackedCode] = useState('');
  const [notice, setNotice] = useState('');

  const menuRef = useRef<HTMLElement | null>(null);

  // Sync RTL + language attribute
  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    localStorage.setItem(LANG_STORAGE_KEY, lang);
  }, [lang]);

  // Sync centralized CSS theme preset
  useEffect(() => {
    const preset = localLightOverride && siteConfig.themePreset === 'dark-premium'
      ? 'premium-minimal'
      : siteConfig.themePreset;
    document.documentElement.setAttribute('data-theme', preset);
    document.documentElement.classList.toggle('dark', preset === 'dark-premium');
  }, [siteConfig.themePreset, localLightOverride]);

  // Handle QR code ?table=T04 and shared ?group=AB12CD URL parameters
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const tbl = params.get('table');
    if (tbl) {
      setTableNumber(tbl.slice(0, 20));
      setServiceMode('dine_in');
    }
    const grp = params.get('group');
    if (grp && /^[A-Za-z0-9]{6}$/.test(grp)) {
      setInitialGroupCode(grp.toUpperCase());
      setView('group');
    }
  }, []);

  // Offline / online indicator
  useEffect(() => {
    const onUp = () => setIsOffline(false);
    const onDown = () => setIsOffline(true);
    window.addEventListener('online', onUp);
    window.addEventListener('offline', onDown);
    return () => {
      window.removeEventListener('online', onUp);
      window.removeEventListener('offline', onDown);
    };
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // Ignore quota errors
    }
  }, [cart]);

  useEffect(() => {
    try {
      localStorage.setItem(FAV_STORAGE_KEY, JSON.stringify(favorites));
    } catch {
      // Ignore
    }
  }, [favorites]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (current) => {
      setUser(current);
      if (current && current.emailVerified) {
        if (current.email === ADMIN_EMAIL) {
          setIsAdmin(true);
        } else {
          setIsAdmin(await checkIsAdminRecord(current.uid));
        }
      } else {
        setIsAdmin(false);
      }
    });
    return unsub;
  }, []);

  const refreshMenu = useCallback(async () => {
    const [{ items, fromFirestore: live }, cfg] = await Promise.all([
      fetchMenuCatalog(),
      fetchSiteConfig(),
    ]);
    setMenuItems(items);
    setFromFirestore(live);
    setSiteConfig(cfg);
  }, []);

  useEffect(() => {
    void refreshMenu();
  }, [refreshMenu]);

  const showToast = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice(''), 2200);
  };

  const handleSignIn = async () => {
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      console.error('Sign in failed:', err);
      if (err instanceof FirebaseError && err.code === 'auth/unauthorized-domain') {
        showToast(
          lang === 'fr'
            ? `Domaine non autorisé: ${window.location.hostname}. Ajoutez-le dans Firebase Authentication.`
            : `Unauthorized domain: ${window.location.hostname}. Add it in Firebase Authentication.`,
        );
      } else {
        showToast(
          lang === 'fr'
            ? 'Connexion impossible. Réessayez.'
            : 'Sign-in failed. Please try again.',
        );
      }
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    if (view === 'admin') setView('home');
  };

  const handleNavigate = (nextView: AppView, scrollToMenu?: boolean) => {
    setView(nextView);
    if (nextView === 'home' && scrollToMenu) {
      window.setTimeout(() => {
        menuRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 60);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const toggleFavorite = (id: string) => {
    setFavorites((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const toggleDietary = (tag: DietaryTag) => {
    setDietaryFilters((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag],
    );
  };

  const toggleAllergen = (key: AllergenKey) => {
    setAvoidAllergens((prev) =>
      prev.includes(key) ? prev.filter((a) => a !== key) : [...prev, key],
    );
  };

  const getDishName = (item: MenuItem) => {
    const meta = getProductMeta(item.id);
    if (lang === 'ar' && meta.nameAr) return meta.nameAr;
    return lang === 'fr' ? item.nameFr : item.nameEn;
  };

  const getDishDesc = (item: MenuItem) => {
    const meta = getProductMeta(item.id);
    if (lang === 'ar' && meta.descriptionAr) return meta.descriptionAr;
    return lang === 'fr' ? item.descriptionFr : item.descriptionEn;
  };

  const addToCart = (incoming: CartItem) => {
    if (cart.length >= MAX_ORDER_LINES && !cart.some((i) => i.cartKey === incoming.cartKey)) {
      showToast(lang === 'fr' ? `Panier limité à ${MAX_ORDER_LINES} lignes` : `Bag limited to ${MAX_ORDER_LINES} lines`);
      return;
    }
    setCart((prev) => {
      const existing = prev.find((i) => i.cartKey === incoming.cartKey);
      if (existing) {
        return prev.map((i) =>
          i.cartKey === incoming.cartKey ? { ...i, quantity: Math.min(MAX_LINE_QTY, i.quantity + incoming.quantity) } : i,
        );
      }
      return [...prev, incoming];
    });
    showToast(lang === 'fr' ? `Ajouté : ${incoming.nameFr}` : `Added: ${incoming.nameEn}`);
  };

  const handleQuickAdd = (item: MenuItem) => {
    if (!item.available) return;
    if (item.isCustomizable) {
      setBuilderItem(item);
      return;
    }
    const meta = getProductMeta(item.id);
    addToCart({
      cartKey: item.id,
      menuItemId: item.id,
      nameFr: item.nameFr,
      nameEn: item.nameEn,
      unitPriceTnd: item.priceTnd,
      quantity: 1,
      imageKey: item.imageKey,
      allergens: meta.allergens,
      calories: meta.calories,
    });
  };

  const handleUpdateQty = (cartKey: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) =>
          item.cartKey === cartKey ? { ...item, quantity: Math.min(MAX_LINE_QTY, item.quantity + delta) } : item,
        )
        .filter((item) => item.quantity > 0),
    );
  };

  const signatureItems = useMemo(
    () => menuItems.filter((item) => item.isSignature && item.imageKey).slice(0, 6),
    [menuItems],
  );

  const filteredMenu = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return menuItems.filter((item) => {
      const meta = getProductMeta(item.id);
      if (activeCategory !== 'all' && item.category !== activeCategory) return false;
      if (favoritesOnly && !favorites.includes(item.id)) return false;
      if (dietaryFilters.length > 0 && !dietaryFilters.every((d) => meta.dietary.includes(d))) {
        return false;
      }
      if (!q) return true;
      return (
        item.nameFr.toLowerCase().includes(q) ||
        item.nameEn.toLowerCase().includes(q) ||
        (meta.nameAr ?? '').includes(q) ||
        item.descriptionFr.toLowerCase().includes(q) ||
        item.descriptionEn.toLowerCase().includes(q)
      );
    });
  }, [menuItems, activeCategory, searchQuery, dietaryFilters, favoritesOnly, favorites]);

  const bagCount = cart.reduce((sum, i) => sum + i.quantity, 0);
  const whatsappShareUrl = `https://wa.me/?text=${encodeURIComponent(
    `${siteConfig.brandName} — Menu digital & commande : ${window.location.origin}`,
  )}`;

  return (
    <ErrorBoundary>
      <div
        className="min-h-screen flex flex-col pb-16"
        style={{ backgroundColor: 'var(--bg)', color: 'var(--text)' }}
      >
        {isOffline && (
          <div className="bg-amber-600 text-white text-xs text-center py-1.5 px-4 font-medium">
            {lang === 'fr'
              ? 'Mode hors ligne — le menu reste consultable, les commandes requièrent internet.'
              : 'Offline mode — menu remains browsable; submitting orders requires connection.'}
          </div>
        )}

        <Header
          brandName={siteConfig.brandName}
          view={view}
          lang={lang}
          bagCount={bagCount}
          isAdmin={isAdmin}
          modules={{
            tableReservation: siteConfig.modules.tableReservation,
            loyalty: siteConfig.modules.loyalty,
            groupOrder: siteConfig.modules.groupOrder,
          }}
          onNavigate={handleNavigate}
          onOpenCart={() => setCartOpen(true)}
        />

        <div className={view === 'home' ? 'flex-1 xl:grid xl:grid-cols-[10rem_minmax(0,1fr)_22rem]' : 'flex-1'}>
        {view === 'home' && (
          <nav aria-label="Categories" className="hidden xl:flex flex-col gap-0.5 sticky top-16 h-[calc(100vh-7.5rem)] overflow-y-auto border-e p-2" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface)' }}>
            {(['all', ...Array.from(new Set(menuItems.map((item) => item.category)))] as ('all' | MenuCategory)[]).map((cat) => (
              <button
                key={cat}
                type="button"
                aria-current={activeCategory === cat}
                onClick={() => {
                  setActiveCategory(cat);
                  menuRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }}
                className="font-display uppercase text-base font-bold leading-tight text-start px-2.5 py-1.5 rounded-md border-s-3 cursor-pointer"
                style={{
                  borderColor: activeCategory === cat ? 'var(--accent)' : 'transparent',
                  backgroundColor: activeCategory === cat ? 'var(--surface-alt)' : 'transparent',
                  color: activeCategory === cat ? 'var(--accent)' : 'var(--text-muted)',
                }}
              >
                {cat === 'all' ? CATEGORY_LABELS[lang].all : (CATEGORY_LABELS[lang][cat] || cat)}
              </button>
            ))}
          </nav>
        )}
        <main className="min-w-0">
          {view === 'home' && (
            <>
              {/* Haut du menu */}
              <section className="px-4 sm:px-6 pt-4 space-y-4">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="me-auto" style={{ color: 'var(--text-muted)' }}>
                    {[BUSINESS.address, BUSINESS.openingHours].filter(Boolean).join(' · ')}{tableNumber ? ` · Table ${tableNumber}` : ''}
                  </span>
                  {siteConfig.modules.callWaiter && <button type="button" onClick={() => setWaiterOpen(true)} className="themed-card inline-flex items-center gap-1.5 px-3 py-2 font-semibold cursor-pointer">
                    <Bell className="w-3.5 h-3.5" /> {lang === 'fr' ? 'Serveur' : lang === 'ar' ? 'النادل' : 'Waiter'}
                  </button>}
                  {siteConfig.modules.groupOrder && <button type="button" onClick={() => handleNavigate('group')} className="themed-card inline-flex items-center gap-1.5 px-3 py-2 font-semibold cursor-pointer">
                    <Users className="w-3.5 h-3.5" /> {lang === 'fr' ? 'Ensemble' : lang === 'ar' ? 'جماعي' : 'Group'}
                  </button>}
                  <button type="button" onClick={() => handleNavigate('track')} className="themed-card px-3 py-2 font-semibold cursor-pointer">
                    {lang === 'fr' ? 'Suivi' : lang === 'ar' ? 'تتبع' : 'Track'}
                  </button>
                  <div className="themed-card inline-flex p-0.5">
                    {(['fr', 'en', 'ar'] as Language[]).map((code) => (
                      <button key={code} type="button" onClick={() => setLang(code)} className="px-2 py-1.5 rounded uppercase font-semibold cursor-pointer"
                        style={{ backgroundColor: lang === code ? 'var(--accent)' : 'transparent', color: lang === code ? 'var(--accent-ink)' : 'var(--text-muted)' }}>
                        {code}
                      </button>
                    ))}
                  </div>
                  <button type="button" onClick={() => setLocalLightOverride((p) => !p)} aria-label="Toggle theme" className="themed-card p-2 cursor-pointer">
                    {localLightOverride ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
                  </button>
                </div>

                {siteConfig.doublePointsActive && (
                  <button type="button" onClick={() => handleNavigate('rewards')} className="themed-card w-full px-4 py-3 text-start font-display uppercase text-lg font-bold cursor-pointer">
                    ★ {lang === 'fr' ? 'Points doublés ×2' : lang === 'ar' ? 'نقاط مضاعفة ×2' : 'Double points ×2'}
                  </button>
                )}

                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 absolute start-4 top-3.5 pointer-events-none" style={{ color: 'var(--text-muted)' }} />
                    <input type="text" value={searchQuery}
                      onChange={(e) => { setSearchQuery(e.target.value); menuRef.current?.scrollIntoView({ block: 'nearest' }); }}
                      placeholder={lang === 'fr' ? 'Rechercher : salade, poulet, crêpe…' : lang === 'ar' ? 'ابحث…' : 'Search: salad, chicken, crêpe…'}
                      className="themed-card w-full ps-11 pe-3 py-3 text-sm" />
                  </div>
                  <button type="button" onClick={() => setFiltersOpen((v) => !v)} aria-expanded={filtersOpen} className="themed-card px-4 cursor-pointer" aria-label="Filtres">
                    <SlidersHorizontal className="w-4 h-4" />
                  </button>
                  <button type="button" onClick={() => setFavoritesOnly((v) => !v)} aria-pressed={favoritesOnly} className="themed-card px-4 cursor-pointer" aria-label="Favoris">
                    <Heart className="w-4 h-4" fill={favoritesOnly ? 'var(--accent)' : 'none'} />
                  </button>
                </div>

                {siteConfig.modules.productBuilder && <button type="button"
                  onClick={() => { const bowl = menuItems.find((m) => m.builderType === 'salad'); if (bowl) setBuilderItem(bowl); }}
                  className="themed-card w-full p-4 flex items-center gap-4 text-start cursor-pointer">
                  <span className="w-20 h-20 rounded-full overflow-hidden shrink-0">
                    <DishImage imageKey={menuItems.find((m) => m.builderType === 'salad')?.imageKey ?? 'salad_bowl'} alt="" />
                  </span>
                  <span className="flex-1 min-w-0">
                    <span className="block font-display uppercase text-2xl sm:text-3xl font-bold">
                      {lang === 'fr' ? 'Compose ta salade' : lang === 'ar' ? 'ركّب سلطتك' : 'Build your salad'}
                    </span>
                    <span className="block text-sm" style={{ color: 'var(--text-muted)' }}>
                      {lang === 'fr' ? 'Kcal et protéines calculées en direct' : lang === 'ar' ? 'السعرات والبروتين مباشرة' : 'Live calories and protein'}
                    </span>
                  </span>
                  <span className="themed-btn-accent w-11 h-11 rounded-full grid place-items-center shrink-0"><ArrowRight className="w-5 h-5 rtl:rotate-180" /></span>
                </button>}
              </section>

              {/* Les plus demandés */}
              <section className="px-4 sm:px-6 pt-6">
                <h2 className="font-display text-3xl font-bold uppercase mb-3">
                  ☆ {lang === 'fr' ? 'Les plus demandés' : lang === 'ar' ? 'الأكثر طلباً' : 'Most requested'}
                </h2>
                <div className="flex gap-3 overflow-x-auto pb-2">
                  {signatureItems.map((item) => (
                    <button key={item.id} type="button" disabled={!item.available} onClick={() => handleQuickAdd(item)}
                      className="themed-card w-44 shrink-0 p-2.5 text-center cursor-pointer disabled:opacity-40">
                      <span className="block aspect-square rounded-lg overflow-hidden"><DishImage imageKey={item.imageKey} alt="" /></span>
                      <span className="block text-sm font-semibold mt-2 truncate">{getDishName(item)}</span>
                      <span className="block font-bold tabular-nums">{formatTnd(item.priceTnd)}</span>
                      <span className="block text-xs font-bold" style={{ color: 'var(--reward)' }}>{getProductMeta(item.id).pointsCost} pts</span>
                    </button>
                  ))}
                </div>
              </section>

              {/* Full Interactive Menu + Allergen/Dietary Filters */}
              <section
                ref={menuRef}
                id="menu"
                className="px-4 sm:px-6 py-6 scroll-mt-16 space-y-4"
                style={{ borderColor: 'var(--border)' }}
              >
                <h2 className="font-display text-3xl font-bold uppercase">
                  {activeCategory === 'all' ? (lang === 'fr' ? 'La carte' : lang === 'ar' ? 'القائمة' : 'Menu') : CATEGORY_LABELS[lang][activeCategory]}
                </h2>

                {/* Categories */}
                <div className="flex xl:hidden items-center gap-1.5 overflow-x-auto pb-1">
                  {(['all', ...Array.from(new Set(menuItems.map((item) => item.category)))] as ('all' | MenuCategory)[]).map((cat) => {
                    const active = activeCategory === cat;
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setActiveCategory(cat)}
                        className="px-3 py-1.5 rounded-md text-[11px] leading-tight font-semibold whitespace-nowrap shrink-0 cursor-pointer border transition-colors"
                        style={{
                          backgroundColor: active ? 'var(--accent)' : 'var(--surface)',
                          color: active ? 'var(--accent-ink)' : 'var(--text-muted)',
                          borderColor: active ? 'var(--accent)' : 'var(--border)',
                        }}
                      >
                        {cat === 'all' ? CATEGORY_LABELS[lang].all : (CATEGORY_LABELS[lang][cat] || cat)}
                      </button>
                    );
                  })}
                </div>

                {/* Dietary & Allergen avoidance filters */}
                <div className={filtersOpen ? 'flex flex-wrap items-center gap-4 text-xs pb-2' : 'hidden'}>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span style={{ color: 'var(--text-muted)' }}>
                      {lang === 'fr' ? 'Régime :' : 'Diet:'}
                    </span>
                    {DIETARY_KEYS.map((tag) => {
                      const active = dietaryFilters.includes(tag);
                      return (
                        <button
                          key={tag}
                          type="button"
                          onClick={() => toggleDietary(tag)}
                          className="px-2.5 py-1 rounded-md border cursor-pointer font-medium"
                          style={{
                            borderColor: active ? 'var(--reward)' : 'var(--border)',
                            color: active ? 'var(--reward)' : 'var(--text-muted)',
                            backgroundColor: 'var(--surface)',
                          }}
                        >
                          {DIETARY_LABELS[lang][tag]}
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <span style={{ color: 'var(--text-muted)' }}>
                      {lang === 'fr' ? 'Éviter allergènes :' : 'Avoid:'}
                    </span>
                    {ALLERGEN_KEYS.map((key) => {
                      const active = avoidAllergens.includes(key);
                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() => toggleAllergen(key)}
                          className="px-2.5 py-1 rounded-md border cursor-pointer font-medium"
                          style={{
                            borderColor: active ? 'var(--danger)' : 'var(--border)',
                            color: active ? 'var(--danger)' : 'var(--text-muted)',
                            backgroundColor: 'var(--surface)',
                          }}
                        >
                          {ALLERGEN_LABELS[lang][key]}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Menu Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-1 2xl:grid-cols-2 gap-4">
                  {filteredMenu.map((item) => {
                    const meta = getProductMeta(item.id);
                    const hasAvoided = avoidAllergens.some((a) => meta.allergens.includes(a));
                    return (
                      <div
                        key={item.id}
                        className={`themed-card min-w-0 p-2.5 flex items-center justify-between gap-3 transition-opacity ${
                          hasAvoided ? 'opacity-40 grayscale' : ''
                        }`}
                      >
                        {item.imageKey && (
                          <div className="w-16 h-16 rounded-lg overflow-hidden shrink-0">
                            <DishImage imageKey={item.imageKey} alt={getDishName(item)} />
                          </div>
                        )}
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-baseline gap-2">
                            <h3 className="text-[15px] font-semibold">{getDishName(item)}</h3>
                            <span className="text-[11px] tabular-nums" style={{ color: 'var(--text-muted)' }}>
                              ~{meta.calories} kcal · {item.prepMinutes} min
                            </span>
                          </div>
                          <p className="text-xs truncate" style={{ color: 'var(--text-muted)' }}>
                            {getDishDesc(item)}
                          </p>
                          <div className="flex flex-wrap items-center gap-x-2 text-[11px] pt-1">
                            <span className="font-mono font-semibold" style={{ color: 'var(--reward)' }}>
                              {meta.pointsCost} pts
                            </span>
                            {meta.allergens.length > 0 && (
                              <span style={{ color: hasAvoided ? 'var(--danger)' : 'var(--text-muted)' }}>
                                · {meta.allergens.map((a) => ALLERGEN_LABELS[lang][a]).join(', ')}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-col items-end gap-2 shrink-0">
                          <span className="text-sm font-bold tabular-nums">{formatTnd(item.priceTnd)}</span>
                          <button
                            type="button"
                            disabled={!item.available}
                            onClick={() => handleQuickAdd(item)}
                            className="themed-btn-accent min-w-10 h-10 px-2 rounded-full text-sm font-bold cursor-pointer disabled:opacity-40"
                            aria-label={`${lang === 'fr' ? 'Ajouter' : 'Add'} ${getDishName(item)}`}
                          >
                            {!item.available ? '—' : cart.some((c) => c.menuItemId === item.id)
                              ? cart.filter((c) => c.menuItemId === item.id).reduce((n, c) => n + c.quantity, 0)
                              : '+'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            </>
          )}

          {view === 'group' && siteConfig.modules.groupOrder && (
            <GroupOrderView
              lang={lang}
              user={user}
              menuItems={menuItems}
              defaultTable={tableNumber}
              initialCode={initialGroupCode}
              onSignIn={handleSignIn}
              onOrderSent={(code) => {
                setTrackedCode(code);
                handleNavigate('track');
              }}
            />
          )}

          {view === 'rewards' && siteConfig.modules.loyalty && (
            <RewardsView
              lang={lang}
              user={user}
              doublePointsActive={siteConfig.doublePointsActive}
              menuItems={menuItems}
              onSignIn={handleSignIn}
            />
          )}

          {view === 'reserve' && siteConfig.modules.tableReservation && (
            <ReserveView
              lang={lang}
              user={user}
              onSignIn={handleSignIn}
              onBooked={() => handleNavigate('account')}
            />
          )}

          {view === 'track' && <TrackOrderView lang={lang} initialCode={trackedCode} />}

          {view === 'account' && (
            <AccountView
              lang={lang}
              user={user}
              onSignIn={handleSignIn}
              onSignOut={handleSignOut}
              onTrackCode={(code) => {
                setTrackedCode(code);
                handleNavigate('track');
              }}
            />
          )}

          {view === 'admin' && isAdmin && (
            <AdminDashboardView
              lang={lang}
              menuItems={menuItems}
              fromFirestore={fromFirestore}
              siteConfig={siteConfig}
              onRefreshMenu={refreshMenu}
              onConfigChanged={setSiteConfig}
              onSignOut={handleSignOut}
            />
          )}
        </main>
        {view === 'home' && (
          <aside className="hidden xl:block sticky top-16 h-[calc(100vh-7.5rem)] border-s" style={{ borderColor: 'var(--border)' }}>
            <CartDrawer
              inline
              open={false}
              lang={lang}
              user={user}
              serviceMode={serviceMode}
              tableNumberDefault={tableNumber}
              doublePointsActive={siteConfig.doublePointsActive}
              modules={{ delivery: siteConfig.modules.delivery, takeaway: siteConfig.modules.takeaway }}
              cart={cart}
              menuItems={menuItems}
              onClose={() => {}}
              onChangeMode={setServiceMode}
              onUpdateQty={handleUpdateQty}
              onQuickAddMenu={handleQuickAdd}
              onClearCart={() => setCart([])}
              onSignIn={handleSignIn}
              onOrderConfirmed={(code) => {
                setTrackedCode(code);
                handleNavigate('track');
              }}
            />
          </aside>
        )}
        </div>

        {/* Business Information Footer */}
        <footer
          className="border-t mt-12"
          style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
        >
          <div className="max-w-7xl mx-auto px-5 sm:px-8 py-12 grid sm:grid-cols-2 lg:grid-cols-4 gap-8 text-xs">
            <div className="space-y-2">
              <div className="font-display text-2xl font-bold uppercase">{siteConfig.brandName}</div>
              <p style={{ color: 'var(--text-muted)' }}>{BUSINESS.address}</p>
              <p className="tabular-nums" style={{ color: 'var(--text-muted)' }}>
                {[BUSINESS.openingHours, BUSINESS.phone].filter(Boolean).join(' · ')}
              </p>
            </div>

            <div className="space-y-2">
              <div className="font-semibold flex items-center gap-1.5">
                <Wifi className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
                <span>Wi-Fi Client</span>
              </div>
              <div className="font-mono" style={{ color: 'var(--text-muted)' }}>
                SSID: {siteConfig.wifiName}
              </div>
              {siteConfig.wifiPassword && (
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard.writeText(siteConfig.wifiPassword);
                    showToast('Wi-Fi password copied');
                  }}
                  className="inline-flex items-center gap-1.5 font-mono cursor-pointer hover:underline"
                  style={{ color: 'var(--reward)' }}
                >
                  <span>{siteConfig.wifiPassword}</span>
                  <Copy className="w-3 h-3" />
                </button>
              )}
            </div>

            <div className="space-y-2">
              <div className="font-semibold">{lang === 'fr' ? 'Partage & Avis' : 'Share & Review'}</div>
              <div className="flex flex-col gap-1.5 items-start" style={{ color: 'var(--text-muted)' }}>
                <a
                  href={whatsappShareUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 hover:underline"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span>{lang === 'fr' ? 'Partager sur WhatsApp' : 'Share via WhatsApp'}</span>
                </a>
                {[
                  { url: BUSINESS.socialLinks.maps, label: 'Maps & Reviews' },
                  { url: BUSINESS.socialLinks.instagram, label: 'Instagram' },
                  { url: BUSINESS.socialLinks.facebook, label: 'Facebook' },
                ].filter((l) => l.url).map((l) => (
                  <a key={l.label} href={l.url} target="_blank" rel="noreferrer" className="hover:underline">{l.label}</a>
                ))}
              </div>
            </div>

            <div className="flex flex-col items-start lg:items-end gap-2 font-medium" style={{ color: 'var(--text-muted)' }}>
              {siteConfig.modules.tableReservation && <button type="button" onClick={() => handleNavigate('reserve')} className="hover:underline cursor-pointer">
                {lang === 'fr' ? 'Réserver une table' : 'Reserve a table'}
              </button>}
              <button type="button" onClick={() => handleNavigate('track')} className="hover:underline cursor-pointer">
                {lang === 'fr' ? 'Suivre une commande' : 'Track order'}
              </button>
              {isAdmin && (
                <button type="button" onClick={() => handleNavigate('admin')} className="hover:underline cursor-pointer" style={{ color: 'var(--accent)' }}>
                  Admin Console
                </button>
              )}
            </div>
          </div>
        </footer>

        {/* Mobile Bottom Navigation (compact single row <= 56px) */}
        <nav
          className="fixed bottom-0 left-0 right-0 z-30 h-14 border-t grid grid-cols-5 xl:grid-cols-4 items-center text-xs font-semibold"
          style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
        >
          {(
            [
              { id: 'home', label: 'Menu' },
              ...(siteConfig.modules.loyalty ? [{ id: 'rewards' as AppView, label: lang === 'fr' ? 'Carte' : 'Card' }] : []),
              ...(siteConfig.modules.tableReservation ? [{ id: 'reserve' as AppView, label: lang === 'fr' ? 'Table' : 'Table' }] : []),
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNavigate(item.id)}
              className="h-full flex items-center justify-center cursor-pointer"
              style={{ color: view === item.id ? 'var(--accent)' : 'var(--text-muted)' }}
            >
              {item.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setCartOpen(true)}
            className="h-full flex xl:hidden items-center justify-center cursor-pointer"
            style={{ color: 'var(--accent)' }}
          >
            {lang === 'fr' ? 'Panier' : lang === 'ar' ? 'السلة' : 'Bag'} ({bagCount})
          </button>
          {siteConfig.modules.callWaiter && <button
            type="button"
            onClick={() => setWaiterOpen(true)}
            className="h-full flex items-center justify-center cursor-pointer"
            style={{ color: 'var(--reward)' }}
          >
            {lang === 'fr' ? 'Serveur' : 'Waiter'}
          </button>}
        </nav>

        {notice && (
          <div
            className="fixed bottom-16 left-1/2 -translate-x-1/2 z-40 px-4 py-2 rounded-lg text-xs font-semibold shadow-lg"
            style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' }}
          >
            {notice}
          </div>
        )}

        {siteConfig.modules.productBuilder && <BowlBuilderModal
          item={builderItem}
          lang={lang}
          onClose={() => setBuilderItem(null)}
          onAdd={addToCart}
        />}

        <CartDrawer
          open={cartOpen}
          lang={lang}
          user={user}
          serviceMode={serviceMode}
          tableNumberDefault={tableNumber}
          doublePointsActive={siteConfig.doublePointsActive}
          modules={{ delivery: siteConfig.modules.delivery, takeaway: siteConfig.modules.takeaway }}
          cart={cart}
          menuItems={menuItems}
          onClose={() => setCartOpen(false)}
          onChangeMode={setServiceMode}
          onUpdateQty={handleUpdateQty}
          onQuickAddMenu={handleQuickAdd}
          onClearCart={() => setCart([])}
          onSignIn={handleSignIn}
          onOrderConfirmed={(code) => {
            setTrackedCode(code);
            handleNavigate('track');
          }}
        />

        {siteConfig.modules.callWaiter && <WaiterCallModal
          open={waiterOpen}
          lang={lang}
          user={user}
          defaultTable={tableNumber}
          onClose={() => setWaiterOpen(false)}
          onSignIn={handleSignIn}
        />}
      </div>
    </ErrorBoundary>
  );
}
