import React, { useEffect, useMemo, useState } from 'react';
import { CustomRequest, Order, PageView, StoreData } from '../types';
import { compressImageFile, FALLBACK_IMG, formatNaira } from '../data/defaultData';
import { submitRemoteCustomRequest, trackRemoteOrder } from '../utils/api';

interface PageViewsProps {
  page: Exclude<PageView, 'home'>;
  store: StoreData;
  supabaseReady?: boolean;
  activeCategory: string;
  searchQuery: string;
  sortMode: string;
  initialTrackOrderId?: string;
  onSelectCategory: (catId: string) => void;
  onSearchChange: (q: string) => void;
  onSortChange: (sort: string) => void;
  onNavigate: (page: PageView) => void;
  onOpenProduct: (productId: string) => void;
  onAddToCart: (productId: string) => void;
  onSubmitCustomRequest: (req: CustomRequest) => void;
  onShowToast: (msg: string, type?: 'success' | 'info' | 'error') => void;
}

export const PageViews: React.FC<PageViewsProps> = ({
  page,
  store,
  supabaseReady = false,
  activeCategory,
  searchQuery,
  sortMode,
  initialTrackOrderId,
  onSelectCategory,
  onSearchChange,
  onSortChange,
  onNavigate,
  onOpenProduct,
  onAddToCart,
  onSubmitCustomRequest,
  onShowToast,
}) => {
  const [trackQuery, setTrackQuery] = useState(initialTrackOrderId || '');
  const [remoteMatchedOrder, setRemoteMatchedOrder] = useState<Order | null>(null);
  const [trackingLoading, setTrackingLoading] = useState(false);

  const [customName, setCustomName] = useState('');
  const [customPhone, setCustomPhone] = useState('');
  const [customEmail, setCustomEmail] = useState('');
  const [furnitureType, setFurnitureType] = useState('Custom Sofa / Sectional');
  const [dimensions, setDimensions] = useState('');
  const [materialColor, setMaterialColor] = useState('');
  const [budget, setBudget] = useState('₦300,000 – ₦600,000');
  const [customNotes, setCustomNotes] = useState('');
  const [referenceImage, setReferenceImage] = useState('');
  const [submittedRequest, setSubmittedRequest] = useState<CustomRequest | null>(null);
  const [submittingCustom, setSubmittingCustom] = useState(false);

  const [contactName, setContactName] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [contactMessage, setContactMessage] = useState('');

  useEffect(() => {
    if (initialTrackOrderId) {
      setTrackQuery(initialTrackOrderId);
    }
  }, [initialTrackOrderId]);

  useEffect(() => {
    if (page !== 'track-order' || !supabaseReady) return;
    const trimmed = trackQuery.trim();
    if (trimmed.length < 4) {
      setRemoteMatchedOrder(null);
      return;
    }
    let cancelled = false;
    setTrackingLoading(true);
    const timer = window.setTimeout(() => {
      trackRemoteOrder(trimmed)
        .then((res) => {
          if (!cancelled) setRemoteMatchedOrder(res.order);
        })
        .catch(() => {
          if (!cancelled) setRemoteMatchedOrder(null);
        })
        .finally(() => {
          if (!cancelled) setTrackingLoading(false);
        });
    }, 220);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [page, supabaseReady, trackQuery]);

  const waDigits = (store.siteConfig.whatsapp || '2347067194177').replace(/\D/g, '');
  const cfg = store.siteConfig;

  const handleImgFallback = (e: React.SyntheticEvent<HTMLImageElement>) => {
    e.currentTarget.onerror = null;
    e.currentTarget.src = FALLBACK_IMG;
  };

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = store.products.filter((p) => {
      const matchCat = activeCategory === 'all' || p.category === activeCategory;
      const matchSearch =
        !q ||
        p.name.toLowerCase().includes(q) ||
        (p.description || '').toLowerCase().includes(q) ||
        (p.category || '').toLowerCase().includes(q);
      return matchCat && matchSearch;
    });

    if (sortMode === 'price-asc') return [...list].sort((a, b) => a.price - b.price);
    if (sortMode === 'price-desc') return [...list].sort((a, b) => b.price - a.price);
    if (sortMode === 'name') return [...list].sort((a, b) => a.name.localeCompare(b.name));
    return [...list].sort((a, b) => (b.featured ? 1 : 0) - (a.featured ? 1 : 0));
  }, [store.products, activeCategory, searchQuery, sortMode]);

  // ==================== 1. FURNITURE / SHOP PAGE ====================
  if (page === 'furniture') {
    return (
      <section className="max-w-[1280px] mx-auto px-5 sm:px-8 lg:px-12 py-12 sm:py-16 space-y-8 bg-[#FAF5ED]">
        <div className="bg-[#FFFDF8] border border-[#E5D9C8] rounded-2xl p-6 sm:p-8 flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-[#7A6555]">
              Norvik Furniture Collection
            </p>
            <h1 className="text-3xl sm:text-4xl font-bold uppercase tracking-tight text-[#2D1C12] mt-1.5">
              All Products
            </h1>
            <p className="text-xs sm:text-sm text-[#6E5849] mt-2 max-w-xl leading-relaxed">
              {cfg.heroSlides?.[0]?.subtitle ||
                'Beautifully crafted sofas, beds, kitchen cabinets and more – designed for your comfort.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search furniture..."
              className="px-4 py-2 text-xs sm:text-sm bg-[#FAF5ED] border border-[#E5D9C8] text-[#2D1C12] placeholder:text-[#7A6555] rounded-full focus:outline-none focus:border-[#D19A4A] w-48 sm:w-56"
            />
            <select
              value={sortMode}
              onChange={(e) => onSortChange(e.target.value)}
              className="px-4 py-2 text-xs sm:text-sm bg-[#FAF5ED] border border-[#E5D9C8] text-[#2D1C12] rounded-full focus:outline-none focus:border-[#D19A4A]"
            >
              <option value="featured">Featured First</option>
              <option value="price-asc">Price: Low to High</option>
              <option value="price-desc">Price: High to Low</option>
              <option value="name">Name: A – Z</option>
            </select>
          </div>
        </div>

        {/* Category Filter Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => onSelectCategory('all')}
              className={`px-4 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 transition border ${
                activeCategory === 'all'
                  ? 'bg-[#D19A4A] text-[#23140B] border-[#D19A4A] hover:bg-[#B57C2E] hover:border-[#B57C2E]'
                  : 'bg-[#FFFDF8] text-[#6E5849] border-[#E5D9C8] hover:bg-[#D19A4A] hover:text-[#23140B] hover:border-[#D19A4A]'
              }`}
            >
              All ({store.products.length})
            </button>
            {store.categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => onSelectCategory(cat.id)}
                className={`px-4 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 transition border ${
                  activeCategory === cat.id
                    ? 'bg-[#D19A4A] text-[#23140B] border-[#D19A4A] hover:bg-[#B57C2E] hover:border-[#B57C2E]'
                    : 'bg-[#FFFDF8] text-[#6E5849] border-[#E5D9C8] hover:bg-[#D19A4A] hover:text-[#23140B] hover:border-[#D19A4A]'
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>

          <span className="text-xs font-medium text-[#7A6555] tabular-nums">
            Showing {filteredProducts.length} {filteredProducts.length === 1 ? 'item' : 'items'}
          </span>
        </div>

        {filteredProducts.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-7">
            {filteredProducts.map((product) => {
              const catName = store.categories.find((c) => c.id === product.category)?.name || 'Furniture';
              return (
                <div
                  key={product.id}
                  className="group flex flex-col bg-[#FFFDF8] border border-[#E5D9C8] hover:border-[#D19A4A] rounded-2xl p-3 shadow-sm transition"
                >
                  <div className="relative aspect-[4/3] bg-[#FAF5ED] rounded-xl overflow-hidden mb-3">
                    <img
                      src={product.image}
                      alt={product.name}
                      referrerPolicy="no-referrer"
                      onError={handleImgFallback}
                      onClick={() => onOpenProduct(product.id)}
                      className="w-full h-full object-cover cursor-pointer group-hover:scale-105 transition-transform duration-500"
                    />
                    <button
                      type="button"
                      onClick={() => onAddToCart(product.id)}
                      aria-label={`Add ${product.name} to cart`}
                      className="absolute bottom-3 right-3 w-9 h-9 rounded-full bg-[#D19A4A] hover:bg-[#B57C2E] text-[#23140B] border border-[#E5D9C8]/80 flex items-center justify-center shadow-md transition active:scale-95"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.4" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M12 5v14M5 12h14" />
                      </svg>
                    </button>
                  </div>

                  <div className="flex items-start justify-between gap-2 px-0.5">
                    <h3
                      onClick={() => onOpenProduct(product.id)}
                      className="text-xs font-bold uppercase tracking-wide text-[#2D1C12] cursor-pointer hover:text-[#B57C2E] truncate transition"
                    >
                      {product.name}
                    </h3>
                    <span className="text-xs font-bold text-[#2D1C12] tabular-nums shrink-0">
                      {formatNaira(product.price)}
                    </span>
                  </div>
                  <div className="text-[11px] text-[#7A6555] mt-0.5 px-0.5 flex items-center gap-1.5">
                    <span>{catName}</span>
                    {product.featured && (
                      <>
                        <span aria-hidden="true">&middot;</span>
                        <span className="text-[#B57C2E] font-semibold">Featured</span>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="bg-[#FFFDF8] border border-[#E5D9C8] rounded-2xl p-12 text-center space-y-3">
            <p className="text-xl font-bold text-[#2D1C12]">No matching furniture found</p>
            <p className="text-xs text-[#6E5849]">Try another search term or browse all categories.</p>
            <button
              type="button"
              onClick={() => {
                onSelectCategory('all');
                onSearchChange('');
              }}
              className="bg-[#D19A4A] hover:bg-[#B57C2E] text-[#23140B] text-xs font-semibold px-6 py-2.5 rounded-full transition"
            >
              Show All Furniture
            </button>
          </div>
        )}
      </section>
    );
  }

  // ==================== 2. CUSTOM ORDER PAGE ====================
  if (page === 'custom-order') {
    const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const compressed = await compressImageFile(file, 900);
        setReferenceImage(compressed);
        onShowToast('Reference photo attached');
      } catch {
        onShowToast('Could not process image file', 'error');
      }
    };

    const handleSubmit = async (e: React.FormEvent) => {
      e.preventDefault();
      if (submittingCustom) return;
      if (supabaseReady) {
        setSubmittingCustom(true);
        try {
          const { request } = await submitRemoteCustomRequest({
            name: customName.trim(),
            phone: customPhone.trim(),
            email: customEmail.trim(),
            furnitureType,
            dimensions: dimensions.trim(),
            materialColor: materialColor.trim(),
            budget,
            notes: customNotes.trim(),
            referenceImage: referenceImage || undefined,
          });
          onSubmitCustomRequest(request);
          setSubmittedRequest(request);
        } catch (err) {
          onShowToast(err instanceof Error ? err.message : 'Could not submit request.', 'error');
        } finally {
          setSubmittingCustom(false);
        }
        return;
      }

      const newReq: CustomRequest = {
        id: 'CST-' + Math.floor(10000 + Math.random() * 90000),
        createdAt: new Date().toISOString(),
        name: customName.trim(),
        phone: customPhone.trim(),
        email: customEmail.trim(),
        furnitureType,
        dimensions: dimensions.trim(),
        materialColor: materialColor.trim(),
        budget,
        notes: customNotes.trim(),
        referenceImage: referenceImage || undefined,
        status: 'New',
      };
      onSubmitCustomRequest(newReq);
      setSubmittedRequest(newReq);
    };

    return (
      <section className="max-w-[1280px] mx-auto px-5 sm:px-8 lg:px-12 py-12 sm:py-16 bg-[#FAF5ED]">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-5 space-y-5">
            <p className="text-xs font-semibold uppercase tracking-widest text-[#7A6555]">
              Bespoke Atelier Service
            </p>
            <h1 className="text-3xl sm:text-4xl font-bold uppercase tracking-tight text-[#2D1C12] leading-tight">
              Custom Designs To Suit Your Space
            </h1>
            <p className="text-xs sm:text-sm text-[#6E5849] leading-relaxed">
              Tailor any sofa, bed frame, kitchen cabinet, wardrobe, or office installation to your exact room dimensions, fabric palette, and seasoned hardwood finish.
            </p>
            <div className="bg-[#FFFDF8] border border-[#E5D9C8] rounded-xl p-5 space-y-2.5">
              <div className="text-xs font-bold uppercase tracking-wider text-[#2D1C12]">
                Atelier Guarantees
              </div>
              <ul className="space-y-2 text-xs text-[#6E5849]">
                <li>&bull; Exact room measurements &amp; layout planning</li>
                <li>&bull; Kiln-dried Mahogany, Iroko &amp; HDF cabinetry</li>
                <li>&bull; Turkish velvet, linen &amp; natural leather swatches</li>
                <li>&bull; White-glove delivery across Lagos, Abuja &amp; Nigeria</li>
              </ul>
            </div>
            <div className="rounded-xl overflow-hidden border border-[#E5D9C8] h-52 bg-[#FFFDF8]">
              <img
                src="https://images.unsplash.com/photo-1581783898377-1c85bf937427?auto=format&fit=crop&w=900&q=80"
                alt="Norvik Craftsmanship"
                referrerPolicy="no-referrer"
                onError={handleImgFallback}
                className="w-full h-full object-cover"
              />
            </div>
          </div>

          <div className="lg:col-span-7 bg-[#FFFDF8] border border-[#E5D9C8] rounded-2xl p-6 sm:p-8 shadow-sm">
            {submittedRequest ? (
              <div className="text-center py-8 space-y-4">
                <div className="w-12 h-12 mx-auto rounded-full bg-[#D19A4A] text-[#23140B] flex items-center justify-center text-xl font-bold">
                  ✓
                </div>
                <h2 className="text-2xl font-bold text-[#2D1C12]">Request Received</h2>
                <p className="text-xs sm:text-sm text-[#6E5849] max-w-md mx-auto">
                  Reference <span className="font-bold text-[#2D1C12] font-mono">{submittedRequest.id}</span> has been logged. Our interior design &amp; workshop team will reach out shortly.
                </p>
                <div className="flex flex-wrap justify-center gap-3 pt-2">
                  <a
                    href={`https://wa.me/${waDigits}?text=${encodeURIComponent(
                      `Hello Norvik, I submitted Custom Design Request ${submittedRequest.id} for ${submittedRequest.furnitureType} (${submittedRequest.dimensions || 'custom dimensions'}).`
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="bg-[#FAF5ED] border border-[#E5D9C8] hover:bg-[#B57C2E] hover:text-[#1D1008] hover:border-[#B57C2E] text-[#2D1C12] font-semibold px-6 py-2.5 rounded-full text-xs transition"
                  >
                    Share Photos via WhatsApp
                  </a>
                  <button
                    type="button"
                    onClick={() => setSubmittedRequest(null)}
                    className="bg-[#D19A4A] hover:bg-[#B57C2E] text-[#23140B] font-semibold px-6 py-2.5 rounded-full text-xs transition"
                  >
                    New Request
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4 text-sm">
                <h2 className="text-xl font-bold uppercase tracking-tight text-[#2D1C12]">Commission Your Piece</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-semibold text-[#2D1C12] mb-1">Your Name *</label>
                    <input
                      type="text"
                      required
                      value={customName}
                      onChange={(e) => setCustomName(e.target.value)}
                      placeholder="Full name"
                      className="w-full px-3.5 py-2.5 bg-[#FAF5ED] border border-[#E5D9C8] text-[#2D1C12] placeholder:text-[#7A6555] rounded-lg text-xs focus:outline-none focus:border-[#D19A4A]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#2D1C12] mb-1">Phone / WhatsApp *</label>
                    <input
                      type="tel"
                      required
                      value={customPhone}
                      onChange={(e) => setCustomPhone(e.target.value)}
                      placeholder="+234..."
                      className="w-full px-3.5 py-2.5 bg-[#FAF5ED] border border-[#E5D9C8] text-[#2D1C12] placeholder:text-[#7A6555] rounded-lg text-xs focus:outline-none focus:border-[#D19A4A]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#2D1C12] mb-1">Furniture / Interior Type *</label>
                    <select
                      value={furnitureType}
                      onChange={(e) => setFurnitureType(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-[#FAF5ED] border border-[#E5D9C8] text-[#2D1C12] rounded-lg text-xs focus:outline-none focus:border-[#D19A4A]"
                    >
                      <option>Custom Sofa / Sectional</option>
                      <option>Bespoke Bed Frame</option>
                      <option>Fitted Kitchen Cabinets</option>
                      <option>Walk-In Wardrobe</option>
                      <option>Dining Table &amp; Chairs</option>
                      <option>TV Media Wall / Office Fit-Out</option>
                      <option>Full Home Furnishing</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#2D1C12] mb-1">Estimated Budget</label>
                    <select
                      value={budget}
                      onChange={(e) => setBudget(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-[#FAF5ED] border border-[#E5D9C8] text-[#2D1C12] rounded-lg text-xs focus:outline-none focus:border-[#D19A4A]"
                    >
                      <option>₦150,000 – ₦300,000</option>
                      <option>₦300,000 – ₦600,000</option>
                      <option>₦600,000 – ₦1,500,000</option>
                      <option>₦1,500,000+</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#2D1C12] mb-1">Space / Dimensions</label>
                    <input
                      type="text"
                      value={dimensions}
                      onChange={(e) => setDimensions(e.target.value)}
                      placeholder="e.g. 320cm x 200cm or 6ft King"
                      className="w-full px-3.5 py-2.5 bg-[#FAF5ED] border border-[#E5D9C8] text-[#2D1C12] placeholder:text-[#7A6555] rounded-lg text-xs focus:outline-none focus:border-[#D19A4A]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#2D1C12] mb-1">Preferred Material / Colour</label>
                    <input
                      type="text"
                      value={materialColor}
                      onChange={(e) => setMaterialColor(e.target.value)}
                      placeholder="e.g. Oatmeal linen, Walnut veneer"
                      className="w-full px-3.5 py-2.5 bg-[#FAF5ED] border border-[#E5D9C8] text-[#2D1C12] placeholder:text-[#7A6555] rounded-lg text-xs focus:outline-none focus:border-[#D19A4A]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#2D1C12] mb-1">Email Address</label>
                  <input
                    type="email"
                    value={customEmail}
                    onChange={(e) => setCustomEmail(e.target.value)}
                    placeholder="Optional email for design quote"
                    className="w-full px-3.5 py-2.5 bg-[#FAF5ED] border border-[#E5D9C8] text-[#2D1C12] placeholder:text-[#7A6555] rounded-lg text-xs focus:outline-none focus:border-[#D19A4A]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#2D1C12] mb-1">Design Details / Notes *</label>
                  <textarea
                    rows={3}
                    required
                    value={customNotes}
                    onChange={(e) => setCustomNotes(e.target.value)}
                    placeholder="Describe your vision, room location, or special storage needs..."
                    className="w-full px-3.5 py-2.5 bg-[#FAF5ED] border border-[#E5D9C8] text-[#2D1C12] placeholder:text-[#7A6555] rounded-lg text-xs focus:outline-none focus:border-[#D19A4A]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#2D1C12] mb-1">
                    Upload Inspiration Image (Optional)
                  </label>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleImageUpload}
                    className="w-full text-xs text-[#6E5849] file:mr-3 file:py-1.5 file:px-4 file:rounded-full file:border-0 file:bg-[#D19A4A] hover:file:bg-[#B57C2E] file:text-[#23140B] file:text-xs file:font-semibold"
                  />
                  {referenceImage && (
                    <img
                      src={referenceImage}
                      alt="Reference preview"
                      className="mt-2 h-24 rounded-lg object-cover border border-[#E5D9C8]"
                    />
                  )}
                </div>

                <button
                  type="submit"
                  className="w-full bg-[#D19A4A] hover:bg-[#B57C2E] text-[#23140B] font-semibold py-3.5 rounded-full text-xs uppercase tracking-wider transition"
                >
                  Submit Custom Design Request &rarr;
                </button>
              </form>
            )}
          </div>
        </div>
      </section>
    );
  }

  // ==================== 3. OUR PROJECTS PAGE ====================
  if (page === 'projects') {
    return (
      <section className="max-w-[1280px] mx-auto px-5 sm:px-8 lg:px-12 py-12 sm:py-16 space-y-12 bg-[#FAF5ED]">
        <div className="bg-[#FFFDF8] border border-[#E5D9C8] rounded-2xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-[#7A6555]">
              Portfolio &amp; Craftsmanship
            </p>
            <h1 className="text-3xl sm:text-4xl font-bold uppercase tracking-tight text-[#2D1C12] mt-1.5">
              Our Projects
            </h1>
            <p className="text-xs sm:text-sm text-[#6E5849] mt-2 max-w-xl leading-relaxed">
              {cfg.craftsmanshipDesc} Explore residential &amp; corporate interiors fitted across Lagos and Abuja.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('custom-order')}
            className="bg-[#D19A4A] hover:bg-[#B57C2E] text-[#23140B] text-xs font-semibold uppercase tracking-wider px-6 py-3 rounded-full transition shrink-0"
          >
            Start Your Project &rarr;
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-7">
          {store.projects.map((proj) => (
            <div
              key={proj.id}
              className="bg-[#FFFDF8] border border-[#E5D9C8] rounded-xl overflow-hidden flex flex-col hover:border-[#D19A4A] shadow-sm transition"
            >
              <div className="h-60 sm:h-68 bg-[#FAF5ED] relative overflow-hidden">
                <img
                  src={proj.image}
                  alt={proj.title}
                  referrerPolicy="no-referrer"
                  onError={handleImgFallback}
                  className="w-full h-full object-cover hover:scale-105 transition-transform duration-700"
                />
              </div>
              <div className="p-6 flex-1 flex flex-col justify-between space-y-4">
                <div>
                  <div className="text-xs font-medium text-[#7A6555] flex items-center gap-2">
                    <span>{proj.category}</span>
                    <span aria-hidden="true">&middot;</span>
                    <span>{proj.location}</span>
                  </div>
                  <h3 className="text-xl font-bold text-[#2D1C12] mt-1.5">{proj.title}</h3>
                  <p className="text-xs sm:text-sm text-[#6E5849] mt-2 leading-relaxed">{proj.summary}</p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('custom-order')}
                  className="text-left text-xs font-semibold text-[#B57C2E] hover:text-[#2D1C12] hover:underline transition"
                >
                  Request Similar Installation &rarr;
                </button>
              </div>
            </div>
          ))}
        </div>

        <div className="bg-[#FFFDF8] border border-[#E5D9C8] rounded-2xl p-6 sm:p-8">
          <div className="text-xs font-semibold uppercase tracking-widest text-[#7A6555] mb-1.5">
            Inside Our Workshop
          </div>
          <h2 className="text-2xl font-bold uppercase tracking-tight text-[#2D1C12] mb-6">{cfg.craftsmanshipTitle}</h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {(cfg.craftsmanshipImages || []).map((item, idx) => (
              <div key={idx} className="bg-[#FAF5ED] border border-[#E5D9C8] rounded-xl overflow-hidden">
                <img
                  src={item.image}
                  alt={item.title}
                  referrerPolicy="no-referrer"
                  onError={handleImgFallback}
                  className="w-full h-40 object-cover"
                />
                <div className="p-3 text-xs font-semibold text-[#2D1C12] text-center">{item.title}</div>
              </div>
            ))}
          </div>
        </div>
      </section>
    );
  }

  // ==================== 4. ABOUT US PAGE ====================
  if (page === 'about') {
    return (
      <section className="max-w-[1280px] mx-auto px-5 sm:px-8 lg:px-12 py-12 sm:py-16 space-y-12 bg-[#FAF5ED]">
        <div className="bg-[#FFFDF8] border border-[#E5D9C8] rounded-2xl p-6 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-6 space-y-5">
            <p className="text-xs font-semibold uppercase tracking-widest text-[#7A6555]">
              Our Story &amp; Quality
            </p>
            <h1 className="text-3xl sm:text-4xl font-bold uppercase tracking-tight text-[#2D1C12] leading-tight">
              Crafting Comfort. Inspiring Living.
            </h1>
            <p className="text-xs sm:text-sm text-[#6E5849] leading-relaxed">
              <strong className="text-[#2D1C12]">NORVIK FURNITURE AND INTERIORS</strong> is a Nigerian bespoke furniture studio dedicated to creating enduring living spaces. Using seasoned kiln-dried hardwood, Italian upholstery fabrics, and precision joinery, we craft pieces meant to last for generations.
            </p>
            <p className="text-xs sm:text-sm text-[#6E5849] leading-relaxed">
              From plush living room sofas and solid mahogany bed frames to fitted kitchen cabinetry and executive suites, every detail is thoughtfully built in our Lagos workshop.
            </p>
            <div className="grid grid-cols-3 gap-4 pt-2">
              <div className="bg-[#FAF5ED] border border-[#E5D9C8] rounded-xl p-4 text-center">
                <div className="text-2xl font-bold text-[#2D1C12] tabular-nums">1,200+</div>
                <div className="text-[11px] font-medium text-[#7A6555] mt-1">Pieces Crafted</div>
              </div>
              <div className="bg-[#FAF5ED] border border-[#E5D9C8] rounded-xl p-4 text-center">
                <div className="text-2xl font-bold text-[#2D1C12] tabular-nums">98%</div>
                <div className="text-[11px] font-medium text-[#7A6555] mt-1">Satisfaction</div>
              </div>
              <div className="bg-[#FAF5ED] border border-[#E5D9C8] rounded-xl p-4 text-center">
                <div className="text-2xl font-bold text-[#2D1C12] tabular-nums">100%</div>
                <div className="text-[11px] font-medium text-[#7A6555] mt-1">Solid Timber</div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="rounded-xl border border-[#E5D9C8] overflow-hidden bg-[#FAF5ED] h-80 sm:h-[400px]">
              <img
                src="https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1200&q=85"
                alt="Norvik Showroom"
                referrerPolicy="no-referrer"
                onError={handleImgFallback}
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {[
            { title: 'Fast & Reliable Delivery', desc: 'Safe white-glove delivery & installation across Lagos, Abuja & Nigeria.' },
            { title: 'Secure Online Payment', desc: 'Direct bank transfer, card payment, and flexible deposit options.' },
            { title: 'Professional Support', desc: 'Dedicated interior advisors available Mon – Sat, 8am – 7pm.' },
            { title: 'Custom Designs', desc: 'Tailored to match your room dimensions, fabric & wood finish.' },
          ].map((val, idx) => (
            <div key={idx} className="bg-[#FFFDF8] border border-[#E5D9C8] rounded-xl p-5 space-y-2">
              <div className="text-xs font-bold uppercase tracking-wide text-[#2D1C12]">{val.title}</div>
              <p className="text-xs text-[#6E5849] leading-relaxed">{val.desc}</p>
            </div>
          ))}
        </div>
      </section>
    );
  }

  // ==================== 5. CONTACT PAGE ====================
  if (page === 'contact') {
    const handleContactSubmit = (e: React.FormEvent) => {
      e.preventDefault();
      const msg = encodeURIComponent(
        `Hello Norvik Furniture & Interiors, my name is ${contactName} (${contactPhone}). ${contactMessage}`
      );
      const link = document.createElement('a');
      link.href = `https://wa.me/${waDigits}?text=${msg}`;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      onShowToast('Opening inquiry with your message!');
      setContactName('');
      setContactPhone('');
      setContactMessage('');
    };

    return (
      <section className="max-w-[1280px] mx-auto px-5 sm:px-8 lg:px-12 py-12 sm:py-16 bg-[#FAF5ED]">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-5 space-y-5">
            <p className="text-xs font-semibold uppercase tracking-widest text-[#7A6555]">Get In Touch</p>
            <h1 className="text-3xl sm:text-4xl font-bold uppercase tracking-tight text-[#2D1C12] leading-tight">
              Visit Our Showroom
            </h1>
            <p className="text-xs sm:text-sm text-[#6E5849] leading-relaxed">
              Call our furniture advisors, explore timber &amp; fabric samples in person, or send a direct inquiry for instant quotes.
            </p>

            <div className="space-y-3 text-xs">
              <div className="bg-[#FFFDF8] border border-[#E5D9C8] rounded-xl p-4 space-y-1">
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#7A6555]">
                  Phone &amp; Showroom Hours
                </div>
                <div className="text-[#2D1C12] font-semibold text-sm">{cfg.phone}</div>
                <div className="text-[#6E5849]">{cfg.hours}</div>
              </div>
              <div className="bg-[#FFFDF8] border border-[#E5D9C8] rounded-xl p-4 space-y-1">
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#7A6555]">
                  Email &amp; Address
                </div>
                <div className="text-[#2D1C12] font-semibold text-sm">{cfg.email}</div>
                <div className="text-[#6E5849]">{cfg.address}</div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 bg-[#FFFDF8] border border-[#E5D9C8] rounded-2xl p-6 sm:p-8 shadow-sm">
            <form onSubmit={handleContactSubmit} className="space-y-4 text-sm">
              <h2 className="text-xl font-bold uppercase tracking-tight text-[#2D1C12]">Send a Message</h2>
              <div>
                <label className="block text-xs font-semibold text-[#2D1C12] mb-1">Your Name *</label>
                <input
                  type="text"
                  required
                  value={contactName}
                  onChange={(e) => setContactName(e.target.value)}
                  placeholder="Full name"
                  className="w-full px-3.5 py-2.5 bg-[#FAF5ED] border border-[#E5D9C8] text-[#2D1C12] placeholder:text-[#7A6555] rounded-lg text-xs focus:outline-none focus:border-[#D19A4A]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#2D1C12] mb-1">Phone Number *</label>
                <input
                  type="tel"
                  required
                  value={contactPhone}
                  onChange={(e) => setContactPhone(e.target.value)}
                  placeholder="+234..."
                  className="w-full px-3.5 py-2.5 bg-[#FAF5ED] border border-[#E5D9C8] text-[#2D1C12] placeholder:text-[#7A6555] rounded-lg text-xs focus:outline-none focus:border-[#D19A4A]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#2D1C12] mb-1">Message *</label>
                <textarea
                  rows={4}
                  required
                  value={contactMessage}
                  onChange={(e) => setContactMessage(e.target.value)}
                  placeholder="How can we help furnish your space?"
                  className="w-full px-3.5 py-2.5 bg-[#FAF5ED] border border-[#E5D9C8] text-[#2D1C12] placeholder:text-[#7A6555] rounded-lg text-xs focus:outline-none focus:border-[#D19A4A]"
                />
              </div>
              <button
                type="submit"
                className="w-full bg-[#D19A4A] hover:bg-[#B57C2E] text-[#23140B] font-semibold py-3.5 rounded-full text-xs uppercase tracking-wider transition"
              >
                Send Message &rarr;
              </button>
            </form>
          </div>
        </div>
      </section>
    );
  }

  // ==================== 6. TRACK ORDER PAGE ====================
  const q = trackQuery.trim().toLowerCase();
  const localMatchedOrder = q
    ? store.orders.find(
        (o) =>
          o.id.toLowerCase() === q ||
          o.phone.replace(/\s+/g, '').includes(q.replace(/\s+/g, '')) ||
          o.items.some((it) => (it.trackingCode || '').toLowerCase() === q)
      )
    : null;
  const matchedOrder = supabaseReady ? remoteMatchedOrder || localMatchedOrder : localMatchedOrder;

  return (
    <section className="max-w-2xl mx-auto px-6 py-14 space-y-6 bg-[#FAF5ED]">
      <div className="text-center space-y-2">
        <p className="text-xs font-semibold uppercase tracking-widest text-[#7A6555]">Order &amp; Product Tracking</p>
        <h1 className="text-3xl font-bold uppercase tracking-tight text-[#2D1C12]">Track Your Order</h1>
        <p className="text-xs sm:text-sm text-[#6E5849]">
          Enter your Norvik Order ID (<span className="font-semibold text-[#2D1C12] font-mono">NRV-...</span>), Product Tracking Code (<span className="font-semibold text-[#2D1C12] font-mono">TRK-...</span>), or phone number.
        </p>
      </div>

      <div className="bg-[#FFFDF8] border border-[#E5D9C8] rounded-2xl p-6 space-y-4 shadow-sm">
        <input
          type="text"
          value={trackQuery}
          onChange={(e) => setTrackQuery(e.target.value)}
          placeholder="Enter Order ID, Product Tracking Code, or Phone..."
          className="w-full px-4 py-3 bg-[#FAF5ED] border border-[#E5D9C8] text-[#2D1C12] placeholder:text-[#7A6555] rounded-lg text-sm focus:outline-none focus:border-[#D19A4A]"
        />

        {q && trackingLoading && (
          <div className="bg-[#FAF5ED] border border-[#E5D9C8] rounded-xl p-4 text-center text-xs text-[#6E5849]">
            Searching tracking records...
          </div>
        )}

        {q && !trackingLoading && !matchedOrder && (
          <div className="bg-[#FAF5ED] border border-[#E5D9C8] rounded-xl p-4 text-center text-xs text-[#6E5849]">
            No order found matching &ldquo;{trackQuery}&rdquo;. Need help? Call {cfg.phone}.
          </div>
        )}

        {matchedOrder && (
          <div className="bg-[#FAF5ED] border border-[#E5D9C8] rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5D9C8] pb-3">
              <div>
                <div className="text-[11px] uppercase tracking-wider text-[#7A6555]">Order ID</div>
                <div className="text-xl font-bold text-[#2D1C12] font-mono">{matchedOrder.id}</div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {matchedOrder.paymentStatus && (
                  <span
                    className={`px-3 py-1 rounded-full text-[11px] font-semibold ${
                      matchedOrder.paymentStatus === 'Confirmed'
                        ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                        : 'bg-amber-100 text-amber-900 border border-amber-300'
                    }`}
                  >
                    Payment: {matchedOrder.paymentStatus}
                  </span>
                )}
                <span className="px-3.5 py-1 rounded-full text-xs font-semibold bg-[#D19A4A] text-[#23140B]">
                  {matchedOrder.status}
                </span>
              </div>
            </div>

            <div className="text-xs text-[#6E5849] space-y-1">
              <div>
                <span className="font-semibold text-[#2D1C12]">Customer:</span> {matchedOrder.customerName}
              </div>
              <div>
                <span className="font-semibold text-[#2D1C12]">Delivery To:</span> {matchedOrder.address},{' '}
                {matchedOrder.city}
              </div>
              <div>
                <span className="font-semibold text-[#2D1C12]">Payment:</span> {matchedOrder.paymentMethod}
              </div>
              <div>
                <span className="font-semibold text-[#2D1C12]">Date:</span>{' '}
                <span className="tabular-nums">{new Date(matchedOrder.createdAt).toLocaleDateString()}</span>
              </div>
            </div>

            <div className="border-t border-[#E5D9C8] pt-3 space-y-2 text-xs">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#2D1C12]">
                Itemized Tracking States
              </div>
              {matchedOrder.items.map((it, idx) => (
                <div
                  key={idx}
                  className="bg-[#FFFDF8] border border-[#E5D9C8] rounded-xl p-3 flex flex-wrap items-center justify-between gap-2"
                >
                  <div>
                    <div className="font-bold text-[#2D1C12]">
                      {it.name} &times; {it.qty}
                    </div>
                    <div className="text-[11px] text-[#6E5849] mt-0.5">
                      Current State:{' '}
                      <span className="font-semibold text-[#2D1C12]">{it.itemState || matchedOrder.status}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {it.trackingCode && (
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(it.trackingCode!).catch(() => {});
                          onShowToast(`Copied tracking code ${it.trackingCode}`);
                        }}
                        className="px-3 py-1 rounded-full bg-[#D19A4A] hover:bg-[#B57C2E] text-[#23140B] font-mono text-[11px] font-semibold transition"
                      >
                        {it.trackingCode} &middot; Copy
                      </button>
                    )}
                    <span className="font-semibold tabular-nums text-[#2D1C12]">
                      {formatNaira(it.price * it.qty)}
                    </span>
                  </div>
                </div>
              ))}
              <div className="flex justify-between font-bold text-sm text-[#2D1C12] pt-2 border-t border-[#E5D9C8] tabular-nums">
                <span>Total</span>
                <span>{formatNaira(matchedOrder.total)}</span>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
