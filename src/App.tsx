import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CART_STORAGE_KEY,
  FALLBACK_IMG,
  HERO_DEFAULT_IMAGE,
  STORAGE_KEY,
  formatNaira,
  loadCart,
  loadStore,
  safeSetStorage,
} from './data/defaultData';
import {
  CartItem,
  CustomerAccount,
  CustomRequest,
  ModalType,
  Order,
  PageView,
  StoreData,
} from './types';
import { PageViews } from './components/PageViews';
import { StoreModals } from './components/StoreModals';
import { AdminPortalModal } from './components/AdminPortalModal';
import { AuthModal } from './components/AuthModal';
import {
  fetchAdminStore,
  fetchApiHealth,
  fetchPublicStore,
  saveAdminStore,
  submitRemoteSubscriber,
} from './utils/api';

interface ToastMessage {
  id: number;
  message: string;
  type: 'success' | 'info' | 'error';
}

export default function App() {
  const [store, setStore] = useState<StoreData>(() => loadStore());
  const [cart, setCart] = useState<CartItem[]>(() => loadCart());
  const [activePage, setActivePage] = useState<PageView>('home');
  const [activeCategory, setActiveCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [searchOpen, setSearchOpen] = useState<boolean>(false);
  const [sortMode, setSortMode] = useState<string>('featured');
  const [isArrivalsHovered, setIsArrivalsHovered] = useState<boolean>(false);
  const [activeCraftIdx, setActiveCraftIdx] = useState<number>(3);
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);
  const [shopDropdownOpen, setShopDropdownOpen] = useState<boolean>(false);
  const [cartOpen, setCartOpen] = useState<boolean>(false);
  const [modal, setModal] = useState<ModalType>({ type: 'none' });
  const [trackOrderId, setTrackOrderId] = useState<string>('');
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [signedInAccount, setSignedInAccount] = useState<CustomerAccount | null>(null);
  const [customerToken, setCustomerToken] = useState<string | null>(null);
  const [customerOrders, setCustomerOrders] = useState<Order[]>([]);
  const [supabaseReady, setSupabaseReady] = useState<boolean>(false);
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [isAdminAuthenticated, setIsAdminAuthenticated] = useState<boolean>(false);
  const [newsletterEmail, setNewsletterEmail] = useState<string>('');
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const shopDropdownRef = useRef<HTMLDivElement>(null);
  const mobileMenuRef = useRef<HTMLDivElement>(null);
  const arrivalsScrollRef = useRef<HTMLDivElement>(null);
  const manualPauseUntilRef = useRef<number>(0);

  const currentUser = useMemo<CustomerAccount | null>(
    () =>
      supabaseReady
        ? signedInAccount
        : currentUserId
        ? store.accounts.find((a) => a.id === currentUserId) || null
        : null,
    [supabaseReady, signedInAccount, currentUserId, store.accounts]
  );

  const showToast = (message: string, type: 'success' | 'info' | 'error' = 'success') => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3200);
  };

  const updateStore = (next: StoreData) => {
    setStore(next);
    const ok = safeSetStorage(STORAGE_KEY, JSON.stringify(next));
    if (!ok) {
      showToast('Preview storage is restricted or full; changes stay active in this session.', 'info');
    }
    if (supabaseReady && adminToken) {
      saveAdminStore(next, adminToken).catch((err) => {
        showToast(
          err instanceof Error ? err.message : 'Failed to sync changes to Supabase.',
          'error'
        );
      });
    }
  };

  const updateCart = (nextCart: CartItem[]) => {
    setCart(nextCart);
    safeSetStorage(CART_STORAGE_KEY, JSON.stringify(nextCart));
  };

  const isManagerHash = (hash: string) => /^#\/?manager\/?$/i.test(hash.trim());

  const closeModal = () => {
    setModal({ type: 'none' });
    if (typeof window !== 'undefined' && isManagerHash(window.location.hash)) {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }
  };

  useEffect(() => {
    const syncManagerFromHash = () => {
      if (isManagerHash(window.location.hash)) {
        setModal({ type: 'admin' });
      }
    };
    syncManagerFromHash();

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeModal();
        setCartOpen(false);
        setSearchOpen(false);
        setShopDropdownOpen(false);
        setMobileMenuOpen(false);
      }
    };
    const handleClickOutside = (e: MouseEvent) => {
      if (shopDropdownRef.current && !shopDropdownRef.current.contains(e.target as Node)) {
        setShopDropdownOpen(false);
      }
      if (mobileMenuRef.current && !mobileMenuRef.current.contains(e.target as Node)) {
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener('hashchange', syncManagerFromHash);
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('mousedown', handleClickOutside);
    return () => {
      window.removeEventListener('hashchange', syncManagerFromHash);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const health = await fetchApiHealth();
        if (!active || !health.configured) return;
        const res = await fetchPublicStore();
        if (!active) return;
        if (res.configured && res.store) {
          setSupabaseReady(true);
          if (res.store.products.length > 0 || res.store.categories.length > 0) {
            setStore(res.store);
            safeSetStorage(STORAGE_KEY, JSON.stringify(res.store));
          }
        }
      } catch {
        // Gracefully stay in local preview mode if API backend is unavailable
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const handleImgFallback = (e: React.SyntheticEvent<HTMLImageElement>) => {
    e.currentTarget.onerror = null;
    e.currentTarget.src = FALLBACK_IMG;
  };

  const navigateTo = (page: PageView, catId?: string) => {
    setActivePage(page);
    if (catId !== undefined) setActiveCategory(catId);
    setShopDropdownOpen(false);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const scrollToHomeSection = (sectionId: string) => {
    setShopDropdownOpen(false);
    setMobileMenuOpen(false);
    if (activePage !== 'home') {
      setActivePage('home');
      setTimeout(() => {
        document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
      }, 60);
    } else {
      document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
    }
  };

  // New Arrivals smooth leftward floating carousel (honors Admin drag-and-drop section placement)
  const orderedNewArrivals = useMemo(() => {
    const inSection = store.products.filter((p) => p.sections?.includes('new-arrivals'));
    if (inSection.length > 0) return inSection;
    const feat = store.products.filter((p) => p.featured);
    return feat.length > 0 ? feat : store.products;
  }, [store.products]);

  const marqueeNewArrivals = useMemo(() => {
    if (!orderedNewArrivals.length) return [];
    return [...orderedNewArrivals, ...orderedNewArrivals];
  }, [orderedNewArrivals]);

  useEffect(() => {
    if (activePage !== 'home' || isArrivalsHovered) return;
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      return;
    }

    let frameId = 0;
    let lastTime = performance.now();
    let pixelCarry = 0;

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
      lastTime = now;

      const el = arrivalsScrollRef.current;
      if (el && now > manualPauseUntilRef.current) {
        const halfWidth = el.scrollWidth / 2;
        if (halfWidth > 0) {
          pixelCarry += dt * 44; // Smooth ~44px/s leftward product drift
          if (pixelCarry >= 1) {
            const step = Math.floor(pixelCarry);
            pixelCarry -= step;
            el.scrollLeft += step;
            if (el.scrollLeft >= halfWidth) {
              el.scrollLeft -= halfWidth;
            }
          }
        }
      }
      frameId = requestAnimationFrame(tick);
    };

    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
  }, [activePage, isArrivalsHovered, marqueeNewArrivals.length]);

  const scrollNewArrivals = (direction: 'prev' | 'next') => {
    const el = arrivalsScrollRef.current;
    if (!el) return;
    manualPauseUntilRef.current = performance.now() + 850;
    const step = Math.min(340, Math.max(260, el.clientWidth * 0.45));
    const halfWidth = el.scrollWidth / 2;

    if (direction === 'prev') {
      if (el.scrollLeft < step && halfWidth > 0) {
        el.scrollLeft += halfWidth;
      }
      el.scrollBy({ left: -step, behavior: 'smooth' });
    } else {
      if (halfWidth > 0 && el.scrollLeft >= halfWidth) {
        el.scrollLeft -= halfWidth;
      }
      el.scrollBy({ left: step, behavior: 'smooth' });
    }
  };

  // All Products filterable grid on home (honors Admin drag-and-drop section placement)
  const homeFilteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = store.products.filter((p) => {
      const inAllSection = !p.sections || p.sections.length === 0 || p.sections.includes('all-products');
      const matchCat = activeCategory === 'all' || p.category === activeCategory;
      const matchSearch =
        !q ||
        p.name.toLowerCase().includes(q) ||
        (p.description || '').toLowerCase().includes(q) ||
        (p.category || '').toLowerCase().includes(q);
      return (inAllSection || activeCategory !== 'all' || Boolean(q)) && matchCat && matchSearch;
    });
    if (sortMode === 'price-asc') return [...list].sort((a, b) => a.price - b.price);
    if (sortMode === 'price-desc') return [...list].sort((a, b) => b.price - a.price);
    if (sortMode === 'name') return [...list].sort((a, b) => a.name.localeCompare(b.name));
    return [...list].sort((a, b) => (b.featured ? 1 : 0) - (a.featured ? 1 : 0));
  }, [store.products, activeCategory, searchQuery, sortMode]);

  const cartDetails = useMemo(() => {
    let subtotal = 0;
    const items = cart
      .map((c) => {
        const product = store.products.find((p) => p.id === c.productId);
        if (!product) return null;
        const lineTotal = product.price * c.qty;
        subtotal += lineTotal;
        return { ...product, qty: c.qty, lineTotal };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
    const totalQty = items.reduce((sum, item) => sum + item.qty, 0);
    return { items, subtotal, totalQty };
  }, [cart, store.products]);

  const addToCart = (productId: string, qty = 1) => {
    const product = store.products.find((p) => p.id === productId);
    if (!product) return;
    const existing = cart.find((item) => item.productId === productId);
    const nextCart = existing
      ? cart.map((item) => (item.productId === productId ? { ...item, qty: item.qty + qty } : item))
      : [...cart, { productId, qty }];
    updateCart(nextCart);
    showToast(`"${product.name}" added to cart!`);
  };

  const updateCartQty = (productId: string, delta: number) => {
    const nextCart = cart
      .map((item) => (item.productId === productId ? { ...item, qty: item.qty + delta } : item))
      .filter((item) => item.qty > 0);
    updateCart(nextCart);
  };

  const removeFromCart = (productId: string) => {
    updateCart(cart.filter((item) => item.productId !== productId));
  };

  const handlePlaceOrder = (order: Order) => {
    if (supabaseReady) {
      if (customerToken) {
        setCustomerOrders((prev) => [order, ...prev]);
      }
      if (adminToken) {
        setStore((prev) => ({ ...prev, orders: [order, ...prev.orders] }));
      }
    } else {
      updateStore({ ...store, orders: [order, ...store.orders] });
    }
    updateCart([]);
    showToast(`Order ${order.id} confirmed!`);
  };

  const handleSubmitCustomRequest = (req: CustomRequest) => {
    if (supabaseReady) {
      if (adminToken) {
        setStore((prev) => ({ ...prev, customRequests: [req, ...prev.customRequests] }));
      }
    } else {
      updateStore({ ...store, customRequests: [req, ...store.customRequests] });
    }
    showToast('Custom design request submitted!');
  };

  const handleNewsletterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const email = newsletterEmail.trim();
    if (!email) return;
    if (supabaseReady) {
      try {
        await submitRemoteSubscriber(email);
        if (
          adminToken &&
          !store.subscribers.some((s) => s.email.toLowerCase() === email.toLowerCase())
        ) {
          setStore((prev) => ({
            ...prev,
            subscribers: [{ email, subscribedAt: new Date().toISOString() }, ...prev.subscribers],
          }));
        }
        setNewsletterEmail('');
        showToast('Subscribed to Norvik design updates & offers!');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Subscription failed.', 'error');
      }
      return;
    }
    if (!store.subscribers.some((s) => s.email.toLowerCase() === email.toLowerCase())) {
      updateStore({
        ...store,
        subscribers: [{ email, subscribedAt: new Date().toISOString() }, ...store.subscribers],
      });
    }
    setNewsletterEmail('');
    showToast('Subscribed to Norvik design updates & offers!');
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    navigateTo('furniture');
  };

  const cfg = store.siteConfig;
  const cleanPhone = (cfg.phone || '+2347067194177').replace(/[^+\d]/g, '');

  const customHeroProduct = store.products.find(
    (p) => p.id !== 'p1' && p.sections?.includes('hero')
  );
  const heroBgImage =
    customHeroProduct?.image || cfg.heroSlides?.[0]?.image || HERO_DEFAULT_IMAGE;

  const curatedComboProducts = store.products.filter((p) =>
    p.sections?.includes('curated-combos')
  );
  const curatedComboFeatured = curatedComboProducts[0];
  const curatedComboMinPrice = curatedComboProducts.length
    ? Math.min(...curatedComboProducts.map((p) => p.price))
    : 195000;

  return (
    <div className="min-h-screen bg-[#FAF5ED] text-[#2D1C12] flex flex-col">
      {/* ==================== TOP HEADER / NAVBAR (Ivory + Light Beige Border) ==================== */}
      <header className="sticky top-0 z-40 bg-[#FFFDF8]/95 backdrop-blur-md border-b border-[#E5D9C8] shadow-xs">
        <div className="max-w-[1280px] mx-auto px-5 sm:px-8 lg:px-12 h-16 flex items-center justify-between gap-6">
          {/* Left: Clean Brand Wordmark */}
          <button
            type="button"
            onClick={() => {
              setActiveCategory('all');
              setSearchQuery('');
              navigateTo('home');
            }}
            className="font-bold text-lg tracking-tight text-[#2D1C12] hover:text-[#B57C2E] whitespace-nowrap shrink-0 transition"
          >
            {cfg.brandName.charAt(0) + cfg.brandName.slice(1).toLowerCase()}
          </button>

          {/* Center: Clean Minimal Navigation Links */}
          <nav className="hidden md:flex items-center gap-6 lg:gap-7 text-xs font-medium text-[#6E5849]">
            {/* Shop + Categories Dropdown */}
            <div ref={shopDropdownRef} className="relative">
              <button
                type="button"
                onClick={() => setShopDropdownOpen((v) => !v)}
                className={`flex items-center gap-1 whitespace-nowrap shrink-0 transition ${
                  activePage === 'furniture' ? 'text-[#2D1C12] font-semibold' : 'hover:text-[#B57C2E]'
                }`}
              >
                <span>Shop</span>
                <svg
                  className={`w-3 h-3 transition-transform ${shopDropdownOpen ? 'rotate-180' : ''}`}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  viewBox="0 0 24 24"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                </svg>
              </button>

              {shopDropdownOpen && (
                <div className="modal-fade absolute left-0 top-full mt-3 w-56 bg-[#FFFDF8] rounded-xl shadow-[0_18px_45px_rgba(45,28,18,0.14)] border border-[#E5D9C8] py-2 z-50">
                  <button
                    type="button"
                    onClick={() => navigateTo('furniture', 'all')}
                    className="w-full text-left px-4 py-2 text-xs font-semibold text-[#2D1C12] hover:bg-[#D19A4A] hover:text-[#23140B] border-b border-[#E5D9C8] transition"
                  >
                    All Products ({store.products.length})
                  </button>
                  {store.categories.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => navigateTo('furniture', cat.id)}
                      className="w-full text-left px-4 py-2 text-xs text-[#6E5849] hover:bg-[#D19A4A] hover:text-[#23140B] transition"
                    >
                      {cat.name}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => scrollToHomeSection('newArrivals')}
              className="whitespace-nowrap shrink-0 hover:text-[#B57C2E] transition"
            >
              New Arrivals
            </button>

            <button
              type="button"
              onClick={() => navigateTo('custom-order')}
              className={`whitespace-nowrap shrink-0 transition ${
                activePage === 'custom-order' ? 'text-[#2D1C12] font-semibold' : 'hover:text-[#B57C2E]'
              }`}
            >
              Custom Order
            </button>

            <button
              type="button"
              onClick={() => navigateTo('projects')}
              className={`whitespace-nowrap shrink-0 transition ${
                activePage === 'projects' ? 'text-[#2D1C12] font-semibold' : 'hover:text-[#B57C2E]'
              }`}
            >
              Projects
            </button>

            <button
              type="button"
              onClick={() => navigateTo('about')}
              className={`whitespace-nowrap shrink-0 transition ${
                activePage === 'about' ? 'text-[#2D1C12] font-semibold' : 'hover:text-[#B57C2E]'
              }`}
            >
              About Us
            </button>

            <button
              type="button"
              onClick={() => navigateTo('contact')}
              className={`whitespace-nowrap shrink-0 transition ${
                activePage === 'contact' ? 'text-[#2D1C12] font-semibold' : 'hover:text-[#B57C2E]'
              }`}
            >
              Contact
            </button>
          </nav>

          {/* Right: Search, Cart, User Account Icons + Responsive Menu Toggle */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {searchOpen && (
              <form
                onSubmit={handleSearchSubmit}
                className="hidden sm:flex items-center bg-[#FAF5ED] border border-[#E5D9C8] rounded-full px-3.5 py-1.5 w-44 md:w-52"
              >
                <input
                  type="text"
                  autoFocus
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search furniture..."
                  className="w-full text-xs text-[#2D1C12] placeholder:text-[#7A6555] bg-transparent focus:outline-none"
                />
              </form>
            )}

            {/* Search Icon */}
            <button
              type="button"
              onClick={() => setSearchOpen((v) => !v)}
              aria-label="Search furniture"
              className="p-2 rounded-full text-[#2D1C12] hover:bg-[#D19A4A] hover:text-[#23140B] transition"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-4.35-4.35M17 11a6 6 0 11-12 0 6 6 0 0112 0z" />
              </svg>
            </button>

            {/* Cart Icon */}
            <button
              type="button"
              onClick={() => setCartOpen(true)}
              aria-label="Open Cart"
              className="relative p-2 rounded-full text-[#2D1C12] hover:bg-[#D19A4A] hover:text-[#23140B] transition"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z"
                />
              </svg>
              {cartDetails.totalQty > 0 && (
                <span className="absolute top-0.5 right-0.5 bg-[#D19A4A] text-[#23140B] text-[9px] font-bold w-4 h-4 rounded-full flex items-center justify-center tabular-nums">
                  {cartDetails.totalQty}
                </span>
              )}
            </button>

            {/* User Account / Sign In Icon */}
            <button
              type="button"
              onClick={() => setModal({ type: 'auth', initialTab: 'signin' })}
              aria-label={currentUser ? `Account: ${currentUser.name}` : 'Sign In or Create Account'}
              title={currentUser ? `Signed in as ${currentUser.name}` : 'Sign In / Create Account'}
              className="relative p-2 rounded-full text-[#2D1C12] hover:bg-[#D19A4A] hover:text-[#23140B] transition flex items-center gap-1.5"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2" />
                <circle cx="12" cy="7" r="4" />
              </svg>
              {currentUser && (
                <>
                  <span className="hidden lg:inline text-[11px] font-semibold max-w-[80px] truncate">
                    {currentUser.name.split(' ')[0]}
                  </span>
                  <span className="lg:hidden absolute top-1 right-1 w-2 h-2 rounded-full bg-[#B57C2E]" />
                </>
              )}
            </button>

            {/* Mobile / Full Menu Dropdown Toggle */}
            <div ref={mobileMenuRef} className="relative md:hidden">
              <button
                type="button"
                onClick={() => setMobileMenuOpen((v) => !v)}
                aria-label="Toggle Menu"
                className="p-2 rounded-full text-[#2D1C12] hover:bg-[#D19A4A] hover:text-[#23140B] transition"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
                </svg>
              </button>

              {mobileMenuOpen && (
                <div className="modal-fade absolute right-0 top-full mt-3 w-72 bg-[#FFFDF8] rounded-2xl shadow-[0_22px_55px_rgba(45,28,18,0.16)] border border-[#E5D9C8] p-4 z-50 space-y-3">
                  <form
                    onSubmit={handleSearchSubmit}
                    className="flex items-center bg-[#FAF5ED] border border-[#E5D9C8] rounded-full px-3 py-1.5"
                  >
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search furniture..."
                      className="w-full text-xs text-[#2D1C12] placeholder:text-[#7A6555] bg-transparent focus:outline-none"
                    />
                    <button
                      type="submit"
                      className="bg-[#D19A4A] hover:bg-[#B57C2E] text-[#23140B] px-2.5 py-0.5 rounded-full text-xs font-semibold ml-2 transition"
                    >
                      Go
                    </button>
                  </form>

                  <div className="space-y-1">
                    {[
                      { id: 'home' as PageView, label: 'Home' },
                      { id: 'furniture' as PageView, label: 'Shop All Products' },
                      { id: 'custom-order' as PageView, label: 'Custom Order' },
                      { id: 'projects' as PageView, label: 'Projects' },
                      { id: 'about' as PageView, label: 'About Us' },
                      { id: 'contact' as PageView, label: 'Contact' },
                      { id: 'track-order' as PageView, label: 'Track Order' },
                    ].map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => navigateTo(item.id, item.id === 'furniture' ? 'all' : undefined)}
                        className={`w-full text-left px-3 py-2 rounded-lg text-xs font-medium flex items-center justify-between transition ${
                          activePage === item.id
                            ? 'bg-[#D19A4A] text-[#23140B] font-semibold'
                            : 'text-[#6E5849] hover:bg-[#D19A4A] hover:text-[#23140B]'
                        }`}
                      >
                        <span>{item.label}</span>
                        <span>&rarr;</span>
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => {
                        setMobileMenuOpen(false);
                        setModal({ type: 'auth', initialTab: 'signin' });
                      }}
                      className="w-full text-left px-3 py-2 rounded-lg text-xs font-semibold text-[#2D1C12] hover:bg-[#D19A4A] hover:text-[#23140B] flex items-center justify-between transition"
                    >
                      <span>{currentUser ? `Account (${currentUser.name.split(' ')[0]})` : 'Sign In / Create Account'}</span>
                      <span>&rarr;</span>
                    </button>
                  </div>

                  <div className="border-t border-[#E5D9C8] pt-2.5 flex items-center justify-between text-[11px] text-[#7A6555]">
                    <span>{cfg.phone}</span>
                    <span>{cfg.hours}</span>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* ==================== PAGE ROUTER ==================== */}
      <main className="flex-1 bg-[#FAF5ED]">
        {activePage === 'home' ? (
          <>
            {/* ==================== 1. FULL-BLEED STUDIO HERO (H1 + Two Buttons Only) ==================== */}
            <section className="relative w-full min-h-[540px] sm:min-h-[620px] lg:min-h-[680px] flex items-center justify-center overflow-hidden bg-[#2D1C12]">
              <img
                src={heroBgImage}
                alt="Norvik Modern Living Room"
                referrerPolicy="no-referrer"
                onError={handleImgFallback}
                className="absolute inset-0 w-full h-full object-cover object-center"
              />
              <div className="absolute inset-0 bg-gradient-to-b from-[#2D1C12]/60 via-[#2D1C12]/25 to-[#2D1C12]/70" />

              <div className="relative z-10 max-w-4xl mx-auto px-5 sm:px-8 text-center space-y-6">
                <h1 className="text-3xl sm:text-5xl lg:text-[58px] font-bold uppercase tracking-tight leading-[1.08] text-[#FFFDF8] drop-shadow-[0_6px_24px_rgba(45,28,18,0.55)] text-balance">
                  MODERN FURNITURE
                  <br />
                  FOR MODERN LIVING
                </h1>

                <div className="flex flex-wrap items-center justify-center gap-3.5">
                  <button
                    type="button"
                    onClick={() => scrollToHomeSection('allProducts')}
                    className="bg-[#D19A4A] hover:bg-[#B57C2E] text-[#23140B] text-xs sm:text-sm font-semibold px-8 py-3 rounded-full shadow-xl transition active:scale-95"
                  >
                    Shop Now
                  </button>
                  <button
                    type="button"
                    onClick={() => navigateTo('custom-order')}
                    className="bg-[#FFFDF8] border border-[#E5D9C8] hover:bg-[#B57C2E] hover:text-[#1D1008] hover:border-[#B57C2E] text-[#2D1C12] text-xs sm:text-sm font-semibold px-8 py-3 rounded-full shadow-xl transition active:scale-95"
                  >
                    Custom Design
                  </button>
                </div>
              </div>
            </section>

            {/* ==================== 2. NEW ARRIVALS SECTION (Separated & Shifted Down + Bedroom Backdrop + Smooth Leftward Floating Scroll) ==================== */}
            <div className="bg-[#FAF5ED] py-6 sm:py-9" />
            <section id="newArrivals" className="relative overflow-hidden bg-[#FFFDF8] border-y border-[#E5D9C8] py-14 sm:py-20">
              {/* Beautiful Interior Bedroom Background Image */}
              <img
                src="/src/assets/images/new_arrivals_bedroom_bg_1795846150700.jpg"
                alt="Luxury interior bedroom backdrop"
                referrerPolicy="no-referrer"
                onError={handleImgFallback}
                className="absolute inset-0 w-full h-full object-cover object-center scale-105"
              />
              {/* Warm dark brown scrim for crisp Ivory typography over bedroom photo */}
              <div className="absolute inset-0 bg-gradient-to-b from-[#2D1C12]/60 via-[#2D1C12]/35 to-[#2D1C12]/70" />

              <div className="relative z-10 max-w-[1360px] mx-auto px-5 sm:px-8 lg:px-12">
                <div className="text-center max-w-xl mx-auto mb-10">
                  <h2 className="text-2xl sm:text-4xl font-bold uppercase tracking-tight text-[#FFFDF8] drop-shadow-sm">
                    NEW ARRIVALS
                  </h2>
                </div>

                {/* Horizontal Scrollable & Smooth Leftward-Floating Track */}
                <div
                  ref={arrivalsScrollRef}
                  onMouseEnter={() => setIsArrivalsHovered(true)}
                  onMouseLeave={() => setIsArrivalsHovered(false)}
                  onTouchStart={() => setIsArrivalsHovered(true)}
                  onTouchEnd={() => setIsArrivalsHovered(false)}
                  onFocus={() => setIsArrivalsHovered(true)}
                  onBlur={() => setIsArrivalsHovered(false)}
                  className="arrivals-scroll flex gap-5 sm:gap-6 overflow-x-auto pb-5 pt-2 select-none"
                >
                  {marqueeNewArrivals.map((product, idx) => {
                    const catName =
                      store.categories.find((c) => c.id === product.category)?.name || 'Furniture';
                    return (
                      <div
                        key={`${product.id}-${idx}`}
                        className="group w-[260px] sm:w-[300px] shrink-0 bg-[#FFFDF8] rounded-2xl p-3 shadow-[0_18px_45px_rgba(45,28,18,0.22)] border border-[#E5D9C8] transition-transform duration-300 hover:-translate-y-1.5 hover:border-[#D19A4A] flex flex-col"
                      >
                        <div className="relative aspect-[4/3] bg-[#FAF5ED] rounded-xl overflow-hidden mb-3">
                          <img
                            src={product.image}
                            alt={product.name}
                            referrerPolicy="no-referrer"
                            onError={handleImgFallback}
                            onClick={() => setModal({ type: 'product', productId: product.id })}
                            className="w-full h-full object-cover cursor-pointer group-hover:scale-105 transition-transform duration-500"
                          />
                          <button
                            type="button"
                            onClick={() => addToCart(product.id)}
                            aria-label={`Add ${product.name} to cart`}
                            className="absolute bottom-3 right-3 w-8 h-8 rounded-full bg-[#D19A4A] hover:bg-[#B57C2E] text-[#23140B] flex items-center justify-center shadow-md transition active:scale-95"
                          >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.4" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" d="M12 5v14M5 12h14" />
                            </svg>
                          </button>
                        </div>

                        <div className="flex items-start justify-between gap-2 px-0.5">
                          <h3
                            onClick={() => setModal({ type: 'product', productId: product.id })}
                            className="text-xs font-bold uppercase tracking-wide text-[#2D1C12] cursor-pointer hover:text-[#B57C2E] truncate transition"
                          >
                            {product.name}
                          </h3>
                          <span className="text-xs font-bold text-[#2D1C12] tabular-nums shrink-0">
                            {formatNaira(product.price)}
                          </span>
                        </div>
                        <div className="text-[11px] text-[#7A6555] mt-0.5 px-0.5 flex items-center gap-1.5">
                          <span className="text-[#D19A4A]">&#9733;</span>
                          <span>4.9</span>
                          <span aria-hidden="true">&middot;</span>
                          <span className="truncate">{catName}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Back & Forward Icon Controls */}
                <div className="flex items-center justify-center gap-3 mt-6">
                  <button
                    type="button"
                    onClick={() => scrollNewArrivals('prev')}
                    aria-label="Scroll back through new arrivals"
                    title="Previous"
                    className="w-10 h-10 rounded-full bg-[#D19A4A] hover:bg-[#B57C2E] text-[#23140B] shadow-lg flex items-center justify-center transition active:scale-95"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
                    </svg>
                  </button>

                  <button
                    type="button"
                    onClick={() => scrollNewArrivals('next')}
                    aria-label="Scroll forward through new arrivals"
                    title="Next"
                    className="w-10 h-10 rounded-full bg-[#D19A4A] hover:bg-[#B57C2E] text-[#23140B] shadow-lg flex items-center justify-center transition active:scale-95"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                    </svg>
                  </button>
                </div>
              </div>
            </section>

            {/* ==================== 3. ALL PRODUCTS SECTION ==================== */}
            <section id="allProducts" className="max-w-[1280px] mx-auto px-5 sm:px-8 lg:px-12 py-12 sm:py-16 bg-[#FAF5ED]">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-8">
                <h2 className="text-2xl sm:text-3xl font-bold uppercase tracking-tight text-[#2D1C12] shrink-0">
                  ALL PRODUCTS
                </h2>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setActiveCategory('all')}
                    className={`px-3.5 py-1.5 rounded-full text-[11px] font-semibold whitespace-nowrap transition border ${
                      activeCategory === 'all'
                        ? 'bg-[#D19A4A] text-[#23140B] border-[#D19A4A] hover:bg-[#B57C2E] hover:border-[#B57C2E]'
                        : 'bg-[#FFFDF8] text-[#6E5849] border-[#E5D9C8] hover:bg-[#D19A4A] hover:text-[#23140B] hover:border-[#D19A4A]'
                    }`}
                  >
                    All
                  </button>
                  {store.categories.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setActiveCategory(cat.id)}
                      className={`px-3.5 py-1.5 rounded-full text-[11px] font-semibold whitespace-nowrap transition border ${
                        activeCategory === cat.id
                          ? 'bg-[#D19A4A] text-[#23140B] border-[#D19A4A] hover:bg-[#B57C2E] hover:border-[#B57C2E]'
                          : 'bg-[#FFFDF8] text-[#6E5849] border-[#E5D9C8] hover:bg-[#D19A4A] hover:text-[#23140B] hover:border-[#D19A4A]'
                      }`}
                    >
                      {cat.name}
                    </button>
                  ))}

                  <select
                    value={sortMode}
                    onChange={(e) => setSortMode(e.target.value)}
                    aria-label="Sort products"
                    className="ml-1 px-3 py-1.5 rounded-full text-[11px] font-medium bg-[#FFFDF8] border border-[#E5D9C8] text-[#2D1C12] focus:outline-none focus:border-[#D19A4A]"
                  >
                    <option value="featured">Featured First</option>
                    <option value="price-asc">Price: Low to High</option>
                    <option value="price-desc">Price: High to Low</option>
                    <option value="name">Name: A – Z</option>
                  </select>
                </div>
              </div>

              {homeFilteredProducts.length > 0 ? (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-7">
                    {homeFilteredProducts.slice(0, 6).map((product) => {
                      const catName =
                        store.categories.find((c) => c.id === product.category)?.name || 'Furniture';
                      return (
                        <div
                          key={product.id}
                          className="group flex flex-col bg-[#FFFDF8] border border-[#E5D9C8] hover:border-[#D19A4A] rounded-2xl p-3 shadow-xs transition"
                        >
                          <div className="relative aspect-[4/3] bg-[#FAF5ED] rounded-xl overflow-hidden mb-3">
                            <img
                              src={product.image}
                              alt={product.name}
                              referrerPolicy="no-referrer"
                              onError={handleImgFallback}
                              onClick={() => setModal({ type: 'product', productId: product.id })}
                              className="w-full h-full object-cover cursor-pointer group-hover:scale-105 transition-transform duration-500"
                            />
                            <button
                              type="button"
                              onClick={() => addToCart(product.id)}
                              aria-label={`Add ${product.name} to cart`}
                              className="absolute bottom-3 right-3 w-8 h-8 rounded-full bg-[#D19A4A] hover:bg-[#B57C2E] text-[#23140B] flex items-center justify-center shadow-md transition active:scale-95"
                            >
                              <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.4" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M12 5v14M5 12h14" />
                              </svg>
                            </button>
                          </div>

                          <div className="flex items-start justify-between gap-2 px-0.5">
                            <h3
                              onClick={() => setModal({ type: 'product', productId: product.id })}
                              className="text-xs font-bold uppercase tracking-wide text-[#2D1C12] cursor-pointer hover:text-[#B57C2E] truncate transition"
                            >
                              {product.name}
                            </h3>
                            <span className="text-xs font-bold text-[#2D1C12] tabular-nums shrink-0">
                              {formatNaira(product.price)}
                            </span>
                          </div>
                          <div className="text-[11px] text-[#7A6555] mt-0.5 px-0.5 flex items-center gap-1.5">
                            <span className="text-[#D19A4A]">&#9733;</span>
                            <span>4.9</span>
                            <span aria-hidden="true">&middot;</span>
                            <span>{catName}</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="mt-10 text-center">
                    <button
                      type="button"
                      onClick={() => navigateTo('furniture', activeCategory)}
                      className="bg-[#D19A4A] hover:bg-[#B57C2E] text-[#23140B] text-xs font-semibold px-8 py-2.5 rounded-full transition"
                    >
                      See All ({homeFilteredProducts.length})
                    </button>
                  </div>
                </>
              ) : (
                <div className="bg-[#FFFDF8] border border-[#E5D9C8] rounded-2xl p-10 text-center space-y-3">
                  <p className="text-lg font-bold text-[#2D1C12]">No matching furniture found</p>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveCategory('all');
                      setSearchQuery('');
                    }}
                    className="bg-[#D19A4A] hover:bg-[#B57C2E] text-[#23140B] text-xs font-semibold px-6 py-2 rounded-full transition"
                  >
                    Show All Furniture
                  </button>
                </div>
              )}
            </section>

            {/* ==================== 4. STYLE MEETS COMFORT / OUR CRAFTSMANSHIP ==================== */}
            <section className="border-y border-[#E5D9C8] bg-[#FFFDF8]">
              <div className="max-w-[1280px] mx-auto px-5 sm:px-8 lg:px-12 py-12 sm:py-16 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
                <div className="lg:col-span-6 space-y-5">
                  <h2 className="text-2xl sm:text-4xl font-bold uppercase tracking-tight leading-tight text-[#2D1C12]">
                    STYLE MEETS
                    <br />
                    COMFORT
                  </h2>
                  <p className="text-xs sm:text-sm text-[#6E5849] leading-relaxed max-w-md">
                    {cfg.craftsmanshipDesc} NORVIK FURNITURE AND INTERIORS crafts residential sofas, solid timber beds, fitted kitchens, and commercial interiors built in Nigeria to stand the test of time.
                  </p>

                  <div className="grid grid-cols-2 gap-6 pt-3 max-w-sm border-t border-[#E5D9C8]">
                    <div>
                      <div className="text-2xl sm:text-3xl font-bold text-[#2D1C12] tabular-nums">1,200+</div>
                      <div className="text-[11px] text-[#7A6555] mt-1 leading-snug">
                        Unique furniture pieces crafted by our workshop team.
                      </div>
                    </div>
                    <div>
                      <div className="text-2xl sm:text-3xl font-bold text-[#2D1C12] tabular-nums">98%</div>
                      <div className="text-[11px] text-[#7A6555] mt-1 leading-snug">
                        Customer satisfaction rate with our products and service.
                      </div>
                    </div>
                  </div>

                  <div className="pt-2 flex flex-wrap gap-3">
                    <button
                      type="button"
                      onClick={() => navigateTo('projects')}
                      className="bg-[#D19A4A] hover:bg-[#B57C2E] text-[#23140B] text-xs font-semibold px-6 py-2.5 rounded-full transition"
                    >
                      Our Projects
                    </button>
                    <button
                      type="button"
                      onClick={() => navigateTo('custom-order')}
                      className="bg-[#FAF5ED] border border-[#E5D9C8] hover:bg-[#B57C2E] hover:text-[#1D1008] hover:border-[#B57C2E] text-[#2D1C12] text-xs font-semibold px-6 py-2.5 rounded-full transition"
                    >
                      Custom Order
                    </button>
                  </div>
                </div>

                <div className="lg:col-span-6">
                  {(() => {
                    const craftList = cfg.craftsmanshipImages || [];
                    const safeCraftIdx =
                      craftList.length > 0 ? Math.min(activeCraftIdx, craftList.length - 1) : 0;
                    const activeCraft = craftList[safeCraftIdx];
                    return (
                      <div className="rounded-2xl overflow-hidden border border-[#E5D9C8] shadow-sm bg-[#FAF5ED]">
                        <div className="relative aspect-[4/3] overflow-hidden bg-[#FAF5ED]">
                          <img
                            src={
                              activeCraft?.image ||
                              'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1200&q=85'
                            }
                            alt={activeCraft?.title || 'Norvik Style Meets Comfort'}
                            referrerPolicy="no-referrer"
                            onError={handleImgFallback}
                            className="w-full h-full object-cover transition-all duration-500"
                          />
                          <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#2D1C12]/75 via-[#2D1C12]/30 to-transparent pointer-events-none" />
                          {activeCraft?.title && (
                            <div className="absolute bottom-3 left-4 right-4 flex items-center justify-between gap-3">
                              <span className="text-xs font-semibold text-[#FFFDF8] tracking-wide">
                                {activeCraft.title}
                              </span>
                              <button
                                type="button"
                                onClick={() => navigateTo('projects')}
                                className="text-[11px] font-semibold text-[#FFFDF8] hover:text-[#D19A4A] underline whitespace-nowrap shrink-0 transition"
                              >
                                View Projects &rarr;
                              </button>
                            </div>
                          )}
                        </div>

                        {/* Merged seamless edge-to-edge craftsmanship strip flush under the main photo */}
                        {craftList.length > 0 && (
                          <div className="grid grid-cols-4 gap-0 divide-x divide-[#E5D9C8] border-t border-[#E5D9C8]">
                            {craftList.map((item, idx) => {
                              const isActive = idx === safeCraftIdx;
                              return (
                                <button
                                  key={idx}
                                  type="button"
                                  onClick={() => setActiveCraftIdx(idx)}
                                  aria-label={`Preview ${item.title}`}
                                  className="group relative h-20 sm:h-24 w-full overflow-hidden bg-[#FAF5ED] focus:outline-none"
                                >
                                  <img
                                    src={item.image}
                                    alt={item.title}
                                    referrerPolicy="no-referrer"
                                    onError={handleImgFallback}
                                    className={`w-full h-full object-cover transition duration-500 ${
                                      isActive
                                        ? 'scale-105 brightness-100'
                                        : 'brightness-85 group-hover:brightness-100 group-hover:scale-105'
                                    }`}
                                  />
                                  {isActive && (
                                    <span className="absolute inset-x-0 top-0 h-0.5 bg-[#D19A4A]" />
                                  )}
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })()}
                </div>
              </div>
            </section>

            {/* ==================== 5. CURATED COMBOS / BESPOKE BANNER ==================== */}
            <section className="max-w-[1280px] mx-auto px-5 sm:px-8 lg:px-12 py-12 sm:py-14">
              <div className="bg-[#FFFDF8] border border-[#E5D9C8] rounded-2xl p-6 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center shadow-xs">
                <div className="lg:col-span-6">
                  <div
                    onClick={() =>
                      curatedComboFeatured &&
                      setModal({ type: 'product', productId: curatedComboFeatured.id })
                    }
                    className={`rounded-xl overflow-hidden h-64 sm:h-72 bg-[#FAF5ED] border border-[#E5D9C8] ${
                      curatedComboFeatured ? 'cursor-pointer' : ''
                    }`}
                  >
                    <img
                      src={
                        curatedComboFeatured?.image ||
                        'https://images.unsplash.com/photo-1555041469-a586c61ea9bc?auto=format&fit=crop&w=1200&q=85'
                      }
                      alt={curatedComboFeatured?.name || 'Curated Norvik Living Set'}
                      referrerPolicy="no-referrer"
                      onError={handleImgFallback}
                      className="w-full h-full object-cover"
                    />
                  </div>
                </div>

                <div className="lg:col-span-6 space-y-4 lg:pl-6">
                  <div className="text-xs font-semibold uppercase tracking-widest text-[#7A6555]">
                    {cfg.hours} &middot; {cfg.phone}
                  </div>
                  <h2 className="text-2xl sm:text-4xl font-bold uppercase tracking-tight text-[#2D1C12] leading-tight">
                    CURATED COMBOS
                    <br />
                    <span className="text-[#B57C2E]">FROM {formatNaira(curatedComboMinPrice)}</span>
                  </h2>
                  <p className="text-xs sm:text-sm text-[#6E5849] max-w-md leading-relaxed">
                    Complete room packages, fitted kitchen cabinetry, walk-in wardrobes, and bespoke sofas built to your exact room measurements.
                  </p>
                  <div className="pt-1 flex flex-wrap gap-3">
                    <button
                      type="button"
                      onClick={() => navigateTo('custom-order')}
                      className="bg-[#D19A4A] hover:bg-[#B57C2E] text-[#23140B] text-xs font-semibold px-7 py-2.5 rounded-full transition"
                    >
                      Shop Now
                    </button>
                    <button
                      type="button"
                      onClick={() => navigateTo('furniture', 'all')}
                      className="bg-[#FAF5ED] border border-[#E5D9C8] hover:bg-[#B57C2E] hover:text-[#1D1008] hover:border-[#B57C2E] text-[#2D1C12] text-xs font-semibold px-6 py-2.5 rounded-full transition"
                    >
                      Explore Catalog
                    </button>
                  </div>
                </div>
              </div>
            </section>

            {/* ==================== 6. CATEGORIES BROWSE & TRUST GUARANTEES ==================== */}
            <section className="max-w-[1280px] mx-auto px-5 sm:px-8 lg:px-12 pb-12 pt-4 bg-[#FAF5ED]">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-lg sm:text-xl font-bold uppercase tracking-tight text-[#2D1C12]">
                  Our Furniture Categories
                </h2>
                <button
                  type="button"
                  onClick={() => navigateTo('furniture', 'all')}
                  className="text-xs font-semibold text-[#B57C2E] hover:text-[#2D1C12] hover:underline transition"
                >
                  Browse All &rarr;
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 mb-12">
                {store.categories.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => navigateTo('furniture', cat.id)}
                    className="group bg-[#FFFDF8] hover:border-[#D19A4A] border border-[#E5D9C8] rounded-xl p-3 text-center transition flex flex-col items-center shadow-xs"
                  >
                    <div className="w-full h-24 rounded-lg overflow-hidden mb-2.5 bg-[#FAF5ED]">
                      <img
                        src={cat.image}
                        alt={cat.name}
                        referrerPolicy="no-referrer"
                        onError={handleImgFallback}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      />
                    </div>
                    <span className="text-xs font-semibold text-[#2D1C12] group-hover:text-[#B57C2E] transition">
                      {cat.name}
                    </span>
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-8 border-t border-[#E5D9C8]">
                {[
                  { title: 'Fast & Reliable Delivery', desc: 'White-glove delivery & installation across Nigeria.' },
                  { title: 'Secure Online Payment', desc: 'Bank transfer, card payment & deposit options.' },
                  { title: 'Professional Support', desc: `Advisors available ${cfg.hours}.` },
                  { title: 'Custom Designs', desc: 'Tailored dimensions, fabrics & timber finishes.' },
                ].map((item, idx) => (
                  <div key={idx} className="bg-[#FFFDF8] border border-[#E5D9C8] rounded-xl p-4 space-y-1">
                    <div className="text-xs font-bold uppercase tracking-wide text-[#2D1C12]">{item.title}</div>
                    <p className="text-xs text-[#6E5849]">{item.desc}</p>
                  </div>
                ))}
              </div>
            </section>
          </>
        ) : (
          <PageViews
            page={activePage}
            store={store}
            supabaseReady={supabaseReady}
            activeCategory={activeCategory}
            searchQuery={searchQuery}
            sortMode={sortMode}
            initialTrackOrderId={trackOrderId}
            onSelectCategory={setActiveCategory}
            onSearchChange={setSearchQuery}
            onSortChange={setSortMode}
            onNavigate={(p) => navigateTo(p)}
            onOpenProduct={(id) => setModal({ type: 'product', productId: id })}
            onAddToCart={addToCart}
            onSubmitCustomRequest={handleSubmitCustomRequest}
            onShowToast={showToast}
          />
        )}
      </main>

      {/* ==================== FOOTER (Black Background) ==================== */}
      <footer className="bg-black border-t border-neutral-800 text-neutral-300 mt-auto">
        <div className="max-w-[1280px] mx-auto px-5 sm:px-8 lg:px-12 py-12">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-4 space-y-3">
              <div className="text-lg font-bold text-[#FFFDF8] tracking-tight">
                {cfg.brandName}{' '}
                <span className="font-normal text-xs text-neutral-400">| {cfg.subBrand}</span>
              </div>
              <p className="text-xs text-neutral-300 leading-relaxed max-w-xs">
                NORVIK FURNITURE AND INTERIORS crafts timeless residential &amp; commercial furniture tailored for elegance, durability, and everyday comfort.
              </p>
              <div className="text-xs text-neutral-400 space-y-1 pt-1">
                <div>
                  Phone:{' '}
                  <a href={`tel:${cleanPhone}`} className="text-[#D19A4A] font-medium hover:text-[#B57C2E] hover:underline transition">
                    {cfg.phone}
                  </a>
                </div>
                <div>Hours: {cfg.hours}</div>
                <div>Email: {cfg.email}</div>
                <div>{cfg.address}</div>
              </div>
            </div>

            <div className="lg:col-span-2">
              <h3 className="font-semibold text-[#FFFDF8] text-xs uppercase tracking-wider mb-3">Quick Links</h3>
              <ul className="space-y-2 text-xs text-neutral-300">
                <li>
                  <button type="button" onClick={() => navigateTo('home')} className="hover:text-[#D19A4A] transition">
                    Home
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => navigateTo('furniture', 'all')}
                    className="hover:text-[#D19A4A] transition"
                  >
                    Shop All
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => navigateTo('custom-order')}
                    className="hover:text-[#D19A4A] transition"
                  >
                    Custom Order
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => navigateTo('projects')}
                    className="hover:text-[#D19A4A] transition"
                  >
                    Our Projects
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => navigateTo('about')} className="hover:text-[#D19A4A] transition">
                    About Us
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => navigateTo('contact')}
                    className="hover:text-[#D19A4A] transition"
                  >
                    Contact Us
                  </button>
                </li>
              </ul>
            </div>

            <div className="lg:col-span-2">
              <h3 className="font-semibold text-[#FFFDF8] text-xs uppercase tracking-wider mb-3">Our Products</h3>
              <ul className="space-y-2 text-xs text-neutral-300">
                {store.categories.map((cat) => (
                  <li key={cat.id}>
                    <button
                      type="button"
                      onClick={() => navigateTo('furniture', cat.id)}
                      className="hover:text-[#D19A4A] transition text-left"
                    >
                      {cat.name}
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            <div className="lg:col-span-4 space-y-3">
              <h3 className="font-semibold text-[#FFFDF8] text-xs uppercase tracking-wider">Stay Connected</h3>
              <p className="text-xs text-neutral-400">Follow us for latest designs &amp; offers</p>
              <form
                onSubmit={handleNewsletterSubmit}
                className="flex rounded-full overflow-hidden bg-neutral-900 border border-neutral-800 p-1"
              >
                <input
                  type="email"
                  required
                  value={newsletterEmail}
                  onChange={(e) => setNewsletterEmail(e.target.value)}
                  placeholder="Enter your email address"
                  className="w-full px-3.5 py-1.5 text-xs text-[#FFFDF8] placeholder:text-neutral-500 bg-transparent focus:outline-none"
                />
                <button
                  type="submit"
                  className="bg-[#D19A4A] hover:bg-[#B57C2E] text-[#23140B] font-semibold text-xs px-4 py-1.5 rounded-full transition shrink-0"
                >
                  Subscribe
                </button>
              </form>

              <div className="pt-1 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => navigateTo('track-order')}
                  className="inline-flex items-center gap-2 bg-[#D19A4A] hover:bg-[#B57C2E] rounded-full px-4 py-2 text-xs font-semibold text-[#23140B] transition"
                >
                  Track Order
                </button>
              </div>
            </div>
          </div>
        </div>

        <div className="border-t border-neutral-800">
          <div className="max-w-[1280px] mx-auto px-5 sm:px-8 lg:px-12 py-4 flex flex-wrap items-center justify-between gap-3 text-xs text-neutral-400">
            <span>&copy; 2026 NORVIK FURNITURE AND INTERIORS. All rights reserved.</span>
            <p className="italic text-neutral-300">{cfg.footerSlogan}</p>
          </div>
        </div>
      </footer>

      {/* ==================== SHOPPING CART SLIDE-OVER DRAWER ==================== */}
      {cartOpen && (
        <div className="fixed inset-0 z-50">
          <div onClick={() => setCartOpen(false)} className="absolute inset-0 bg-[#2D1C12]/60 backdrop-blur-sm" />
          <div className="absolute right-0 top-0 bottom-0 w-full max-w-md bg-[#FAF5ED] border-l border-[#E5D9C8] shadow-2xl flex flex-col text-[#2D1C12]">
            <div className="bg-[#FFFDF8] border-b border-[#E5D9C8] text-[#2D1C12] px-5 py-4 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <svg className="w-5 h-5 text-[#B57C2E]" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z"
                  />
                </svg>
                <h3 className="text-sm font-bold uppercase tracking-wider">Your Shopping Cart</h3>
              </div>
              <button
                type="button"
                onClick={() => setCartOpen(false)}
                aria-label="Close cart"
                className="text-[#7A6555] hover:text-[#B57C2E] text-2xl leading-none transition"
              >
                &times;
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-4 bg-[#FAF5ED]">
              {!cartDetails.items.length ? (
                <div className="text-center py-16 space-y-3">
                  <p className="text-base font-bold text-[#2D1C12]">Your cart is empty</p>
                  <p className="text-xs text-[#6E5849]">Explore our handcrafted sofas, beds, and kitchen cabinets.</p>
                </div>
              ) : (
                cartDetails.items.map((item) => (
                  <div
                    key={item.id}
                    className="flex gap-3 bg-[#FFFDF8] p-3.5 rounded-xl border border-[#E5D9C8] shadow-xs"
                  >
                    <img
                      src={item.image}
                      alt={item.name}
                      referrerPolicy="no-referrer"
                      onError={handleImgFallback}
                      className="w-20 h-20 object-cover rounded-lg shrink-0 bg-[#FAF5ED]"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex justify-between items-start gap-2">
                        <h4 className="font-bold text-xs text-[#2D1C12] truncate">{item.name}</h4>
                        <button
                          type="button"
                          onClick={() => removeFromCart(item.id)}
                          className="text-xs text-red-700 hover:text-[#B57C2E] hover:underline shrink-0 transition"
                        >
                          Remove
                        </button>
                      </div>
                      <p className="text-xs text-[#7A6555] mt-0.5 tabular-nums">{formatNaira(item.price)} each</p>
                      <div className="mt-2.5 flex items-center justify-between">
                        <div className="inline-flex items-center border border-[#E5D9C8] rounded-full overflow-hidden bg-[#FAF5ED]">
                          <button
                            type="button"
                            onClick={() => updateCartQty(item.id, -1)}
                            className="px-2.5 py-0.5 hover:bg-[#B57C2E] hover:text-[#1D1008] font-bold text-sm transition"
                          >
                            -
                          </button>
                          <span className="px-3 text-xs font-semibold tabular-nums">{item.qty}</span>
                          <button
                            type="button"
                            onClick={() => updateCartQty(item.id, 1)}
                            className="px-2.5 py-0.5 hover:bg-[#B57C2E] hover:text-[#1D1008] font-bold text-sm transition"
                          >
                            +
                          </button>
                        </div>
                        <span className="font-bold text-sm text-[#2D1C12] tabular-nums">
                          {formatNaira(item.lineTotal)}
                        </span>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>

            {cartDetails.items.length > 0 && (
              <div className="border-t border-[#E5D9C8] bg-[#FFFDF8] p-5 space-y-3">
                <div className="flex justify-between text-sm text-[#6E5849]">
                  <span>Subtotal</span>
                  <span className="font-bold text-[#2D1C12] tabular-nums">{formatNaira(cartDetails.subtotal)}</span>
                </div>
                <div className="flex justify-between text-xs text-[#7A6555]">
                  <span>Estimated Delivery</span>
                  <span className="text-[#2D1C12] font-medium">Calculated at checkout</span>
                </div>
                <div className="pt-2 flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setCartOpen(false);
                      setModal({ type: 'checkout' });
                    }}
                    className="w-full bg-[#D19A4A] hover:bg-[#B57C2E] text-[#23140B] font-semibold py-3 rounded-full shadow-md transition text-xs uppercase tracking-wider"
                  >
                    Proceed to Checkout &rarr;
                  </button>
                  <button
                    type="button"
                    onClick={() => setCartOpen(false)}
                    className="w-full text-xs text-[#6E5849] hover:bg-[#B57C2E] hover:text-[#1D1008] rounded-full py-1.5 transition"
                  >
                    Continue Shopping
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================== MODALS ==================== */}
      <StoreModals
        modal={modal}
        store={store}
        currentUser={currentUser}
        supabaseReady={supabaseReady}
        customerToken={customerToken}
        cartItems={cartDetails.items}
        cartSubtotal={cartDetails.subtotal}
        onClose={closeModal}
        onAddToCart={addToCart}
        onPlaceOrder={handlePlaceOrder}
        onNavigateToTrackOrder={(orderId) => {
          setTrackOrderId(orderId);
          navigateTo('track-order');
        }}
        onShowToast={showToast}
      />

      <AuthModal
        isOpen={modal.type === 'auth'}
        initialTab={modal.type === 'auth' ? modal.initialTab : 'signin'}
        store={store}
        supabaseReady={supabaseReady}
        currentUser={currentUser}
        customerOrders={customerOrders}
        onClose={closeModal}
        onUpdateStore={updateStore}
        onLoginSuccess={(acc, token, orders) => {
          setCurrentUserId(acc.id);
          setSignedInAccount(acc);
          if (token) setCustomerToken(token);
          if (orders) setCustomerOrders(orders);
        }}
        onLogout={() => {
          setCurrentUserId(null);
          setSignedInAccount(null);
          setCustomerToken(null);
          setCustomerOrders([]);
          showToast('Signed out of your Norvik client account', 'info');
        }}
        onNavigateToTrackOrder={(orderId) => {
          setTrackOrderId(orderId);
          navigateTo('track-order');
        }}
        onShowToast={showToast}
      />

      <AdminPortalModal
        isOpen={modal.type === 'admin'}
        isAuthenticated={Boolean(isAdminAuthenticated && adminToken)}
        supabaseReady={supabaseReady}
        adminToken={adminToken}
        store={store}
        onAuthenticate={async (token) => {
          setAdminToken(token);
          setIsAdminAuthenticated(true);
          if (supabaseReady) {
            try {
              const res = await fetchAdminStore(token);
              setStore(res.store);
              safeSetStorage(STORAGE_KEY, JSON.stringify(res.store));
            } catch (err) {
              showToast(
                err instanceof Error
                  ? err.message
                  : 'Could not load global admin workspace from Supabase.',
                'error'
              );
            }
          }
        }}
        onLogout={async () => {
          setAdminToken(null);
          setIsAdminAuthenticated(false);
          if (supabaseReady) {
            try {
              const res = await fetchPublicStore();
              if (res.configured && res.store) {
                setStore(res.store);
              }
            } catch {
              // ignore cleanup fetch error
            }
          }
          showToast('Signed out of Operations Console', 'info');
        }}
        onClose={closeModal}
        onUpdateStore={updateStore}
        onShowToast={showToast}
      />

      {/* ==================== TOAST NOTIFICATIONS ==================== */}
      <div className="fixed top-6 right-6 z-[60] space-y-2 pointer-events-none">
        {toasts.map((t) => {
          const bg =
            t.type === 'error'
              ? 'bg-red-700 border-red-400 text-white'
              : t.type === 'info'
              ? 'bg-[#FFFDF8] border-[#E5D9C8] text-[#2D1C12]'
              : 'bg-[#2D1C12] border-[#D19A4A] text-[#FFFDF8]';
          return (
            <div
              key={t.id}
              className={`pointer-events-auto ${bg} border px-4 py-3 rounded-lg shadow-xl text-xs sm:text-sm font-medium flex items-center gap-2 max-w-xs modal-fade`}
            >
              <span>{t.message}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
