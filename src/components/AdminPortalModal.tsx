import React, { useMemo, useState } from 'react';
import {
  Briefcase,
  CheckCircle2,
  CreditCard,
  Download,
  FolderTree,
  GripVertical,
  KeyRound,
  Landmark,
  LayoutDashboard,
  Lock,
  LogOut,
  Mail,
  Menu,
  Package,
  PenTool,
  Plus,
  Search,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Trash2,
  Unlock,
  UploadCloud,
  Users,
  X,
} from 'lucide-react';
import {
  AdminTab,
  BankAccount,
  Category,
  OrderStatus,
  PaymentGateway,
  Product,
  ProductSection,
  ProductTrackState,
  Project,
  RecoveryMessage,
  StoreData,
} from '../types';
import {
  compressImageFile,
  DEFAULT_DATA,
  DEFAULT_RECOVERY_PIN,
  deepClone,
  FALLBACK_IMG,
  formatNaira,
  LUXURY_INTERIOR_CATEGORIES,
} from '../data/defaultData';
import { sanitizeExternalUrl } from '../utils/security';
import {
  claimAdminPasscode,
  fetchAdminStatus,
  loginAdminPasscode,
  uploadAdminImage,
} from '../utils/api';

interface AdminPortalModalProps {
  isOpen: boolean;
  isAuthenticated: boolean;
  supabaseReady?: boolean;
  adminToken?: string | null;
  store: StoreData;
  onAuthenticate: (token: string) => void;
  onLogout?: () => void;
  onClose: () => void;
  onUpdateStore: (next: StoreData) => void;
  onShowToast: (msg: string, type?: 'success' | 'info' | 'error') => void;
}

const SECTION_META: Array<{ id: ProductSection; label: string; desc: string }> = [
  { id: 'hero', label: 'Hero Showcase', desc: 'Featured in top full-bleed hero' },
  { id: 'new-arrivals', label: 'New Arrivals', desc: 'Floating bedroom showcase scroll' },
  { id: 'all-products', label: 'All Products', desc: 'Main catalog & storefront grid' },
  { id: 'curated-combos', label: 'Curated Combos', desc: 'Curated room packages banner' },
];

const PRODUCT_STATES: ProductTrackState[] = [
  'Payment Submitted',
  'Payment Confirmed',
  'In Workshop',
  'Finishing & QC',
  'Out for Delivery',
  'Delivered',
];

export const AdminPortalModal: React.FC<AdminPortalModalProps> = ({
  isOpen,
  isAuthenticated,
  supabaseReady = false,
  adminToken = null,
  store,
  onAuthenticate,
  onLogout,
  onClose,
  onUpdateStore,
  onShowToast,
}) => {
  const [passwordInput, setPasswordInput] = useState('');
  const [confirmClaimInput, setConfirmClaimInput] = useState('');
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [hasServerPasscode, setHasServerPasscode] = useState<boolean>(true);
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [adminSearch, setAdminSearch] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState<string>('All');
  const [confirmReset, setConfirmReset] = useState(false);

  React.useEffect(() => {
    if (!isOpen || isAuthenticated) return;
    let active = true;
    fetchAdminStatus()
      .then((res) => {
        if (active) setHasServerPasscode(res.hasPasscode);
      })
      .catch(() => {
        if (active) setHasServerPasscode(true);
      });
    return () => {
      active = false;
    };
  }, [isOpen, isAuthenticated]);

  // Yes / No Delete confirmation modal state
  const [pendingDelete, setPendingDelete] = useState<{
    kind: 'product' | 'account' | 'order' | 'category' | 'project' | 'bank' | 'gateway';
    id: string;
    label: string;
  } | null>(null);

  // Product editor + drag-and-drop state
  const [showProductForm, setShowProductForm] = useState(false);
  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [pName, setPName] = useState('');
  const availableCategories = useMemo<Category[]>(() => {
    const map = new Map<string, Category>();
    store.categories.forEach((c) => {
      if (c && c.id) map.set(c.id, c);
    });
    LUXURY_INTERIOR_CATEGORIES.forEach((preset) => {
      if (!map.has(preset.id)) map.set(preset.id, preset);
    });
    if (map.size === 0) {
      DEFAULT_DATA.categories.forEach((c) => map.set(c.id, c));
    }
    return Array.from(map.values());
  }, [store.categories]);

  const [pCategory, setPCategory] = useState(
    () => store.categories[0]?.id || DEFAULT_DATA.categories[0]?.id || 'sofas'
  );
  const [pPrice, setPPrice] = useState('');
  const [pDimensions, setPDimensions] = useState('');
  const [pMaterial, setPMaterial] = useState('');
  const [pDescription, setPDescription] = useState('');
  const [pImage, setPImage] = useState('');
  const [pFeatured, setPFeatured] = useState(true);
  const [pSections, setPSections] = useState<ProductSection[]>(['new-arrivals', 'all-products']);
  const [isDraggingImage, setIsDraggingImage] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [draggedProductId, setDraggedProductId] = useState<string | null>(null);
  const [dragOverSection, setDragOverSection] = useState<ProductSection | null>(null);

  // Category form state
  const [cName, setCName] = useState('');
  const [cImage, setCImage] = useState('');

  // Project form state
  const [projTitle, setProjTitle] = useState('');
  const [projLocation, setProjLocation] = useState('');
  const [projCategory, setProjCategory] = useState('Residential Interior');
  const [projImage, setProjImage] = useState('');
  const [projSummary, setProjSummary] = useState('');

  // Payment accounts & gateways form state
  const [bankName, setBankName] = useState('');
  const [accountName, setAccountName] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [bankInstructions, setBankInstructions] = useState('');
  const [gwName, setGwName] = useState('');
  const [gwLink, setGwLink] = useState('');
  const [gwInstructions, setGwInstructions] = useState('');
  const [recoveryPinInput, setRecoveryPinInput] = useState(
    store.siteConfig.recoveryPin || DEFAULT_RECOVERY_PIN
  );

  // Settings form state
  const [cfgPhone, setCfgPhone] = useState(store.siteConfig.phone);
  const [cfgWhatsapp, setCfgWhatsapp] = useState(store.siteConfig.whatsapp);
  const [cfgHours, setCfgHours] = useState(store.siteConfig.hours);
  const [cfgSlogan, setCfgSlogan] = useState(store.siteConfig.slogan);
  const [cfgFooterSlogan, setCfgFooterSlogan] = useState(store.siteConfig.footerSlogan);
  const [cfgAddress, setCfgAddress] = useState(store.siteConfig.address);
  const [cfgEmail, setCfgEmail] = useState(store.siteConfig.email);
  const [cfgCraftTitle, setCfgCraftTitle] = useState(store.siteConfig.craftsmanshipTitle);
  const [cfgCraftDesc, setCfgCraftDesc] = useState(store.siteConfig.craftsmanshipDesc);

  const metrics = useMemo(() => {
    const orderRevenue = store.orders
      .filter((o) => o.status !== 'Cancelled')
      .reduce((sum, o) => sum + (o.total || 0), 0);
    const pendingOrders = store.orders.filter(
      (o) => o.status === 'Pending' || o.status === 'In Production'
    ).length;
    const avgProductPrice = store.products.length
      ? Math.round(store.products.reduce((s, p) => s + p.price, 0) / store.products.length)
      : 0;
    const openCustomRequests = store.customRequests.filter((r) => r.status !== 'Completed').length;
    return { orderRevenue, pendingOrders, avgProductPrice, openCustomRequests };
  }, [store.orders, store.products, store.customRequests]);

  const filteredProducts = useMemo(() => {
    const q = adminSearch.trim().toLowerCase();
    if (!q) return store.products;
    return store.products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.id.toLowerCase().includes(q)
    );
  }, [store.products, adminSearch]);

  const filteredOrders = useMemo(() => {
    const q = adminSearch.trim().toLowerCase();
    return store.orders.filter((o) => {
      const matchStatus = orderStatusFilter === 'All' || o.status === orderStatusFilter;
      const matchQ =
        !q ||
        o.id.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        o.phone.toLowerCase().includes(q) ||
        o.items.some((it) => (it.trackingCode || '').toLowerCase().includes(q));
      return matchStatus && matchQ;
    });
  }, [store.orders, orderStatusFilter, adminSearch]);

  const filteredAccounts = useMemo(() => {
    const q = adminSearch.trim().toLowerCase();
    if (!q) return store.accounts;
    return store.accounts.filter(
      (a) =>
        a.name.toLowerCase().includes(q) ||
        a.email.toLowerCase().includes(q) ||
        a.phone.toLowerCase().includes(q)
    );
  }, [store.accounts, adminSearch]);

  if (!isOpen) return null;

  const handleImgFallback = (e: React.SyntheticEvent<HTMLImageElement>) => {
    e.currentTarget.onerror = null;
    e.currentTarget.src = FALLBACK_IMG;
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthLoading(true);
    try {
      if (!hasServerPasscode) {
        if (passwordInput.trim().length < 6) {
          setAuthError('Please choose a password of at least 6 characters.');
          setAuthLoading(false);
          return;
        }
        if (passwordInput !== confirmClaimInput) {
          setAuthError('Password and confirmation do not match.');
          setAuthLoading(false);
          return;
        }
        const { token } = await claimAdminPasscode(passwordInput);
        setPasswordInput('');
        setConfirmClaimInput('');
        setHasServerPasscode(true);
        onAuthenticate(token);
        onShowToast('Administrator password configured & signed in!');
      } else {
        const { token } = await loginAdminPasscode(passwordInput);
        setPasswordInput('');
        onAuthenticate(token);
        onShowToast('Signed in to Norvik Operations Console');
      }
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setAuthLoading(false);
    }
  };

  if (!isAuthenticated) {
    return (
      <div
        onClick={(e) => e.target === e.currentTarget && onClose()}
        className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-sm"
      >
        <div className="modal-fade w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden">
          <div className="bg-[#0F172A] text-white px-6 py-5 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-[#1E3F39] text-white flex items-center justify-center">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold leading-tight">NORVIK Operations Console</h3>
                <p className="text-[11px] text-slate-400">
                  {hasServerPasscode ? 'Administrator Authentication' : 'Initial Administrator Setup'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close admin login"
              className="text-slate-400 hover:text-white p-1"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          <form onSubmit={handleLogin} className="p-6 space-y-4">
            <div className="flex items-center justify-between bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-[11px]">
              <span className="font-semibold text-slate-700">Database Sync</span>
              <span className={`font-semibold ${supabaseReady ? 'text-emerald-700' : 'text-amber-700'}`}>
                {supabaseReady ? 'Connected to Supabase (Global)' : 'Local Storage Mode'}
              </span>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              {hasServerPasscode
                ? 'Sign in with your administrator password to manage furniture sections, accounts, payment gateways, orders, and tracking states.'
                : 'No ADMIN_PASSWORD environment variable is set yet. Create your initial administrator password below (or set ADMIN_PASSWORD in your environment variables).'}
            </p>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                {hasServerPasscode ? 'Administrator Password' : 'Choose Administrator Password (min 6 chars)'}
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  required
                  autoFocus
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  placeholder="Enter password"
                  className="w-full pl-9 pr-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm focus:outline-none focus:border-[#1E3F39] focus:bg-white"
                />
              </div>
            </div>
            {!hasServerPasscode && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Confirm Administrator Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    required
                    value={confirmClaimInput}
                    onChange={(e) => setConfirmClaimInput(e.target.value)}
                    placeholder="Re-enter password"
                    className="w-full pl-9 pr-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm focus:outline-none focus:border-[#1E3F39] focus:bg-white"
                  />
                </div>
              </div>
            )}
            {authError && <p className="text-xs text-red-600 font-medium">{authError}</p>}
            <button
              type="submit"
              disabled={authLoading}
              className="w-full bg-[#0F172A] hover:bg-gold-500 hover:text-onyx-900 disabled:opacity-60 text-white font-semibold py-2.5 rounded-lg text-xs uppercase tracking-wider transition"
            >
              {authLoading
                ? 'Verifying...'
                : hasServerPasscode
                ? 'Sign In to Console'
                : 'Set Password & Enter Console'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  // ==================== YES / NO DELETE CONFIRMATION HANDLER ====================
  const executeConfirmedDelete = () => {
    if (!pendingDelete) return;
    const { kind, id, label } = pendingDelete;
    if (kind === 'product') {
      onUpdateStore({ ...store, products: store.products.filter((p) => p.id !== id) });
      onShowToast(`Deleted product "${label}"`);
    } else if (kind === 'account') {
      onUpdateStore({
        ...store,
        accounts: store.accounts.filter((a) => a.id !== id),
        recoveryMessages: store.recoveryMessages.filter((r) => r.accountId !== id),
      });
      onShowToast(`Deleted customer account "${label}"`);
    } else if (kind === 'order') {
      onUpdateStore({ ...store, orders: store.orders.filter((o) => o.id !== id) });
      onShowToast(`Deleted order ${label}`);
    } else if (kind === 'category') {
      onUpdateStore({ ...store, categories: store.categories.filter((c) => c.id !== id) });
      onShowToast(`Deleted category "${label}"`);
    } else if (kind === 'project') {
      onUpdateStore({ ...store, projects: store.projects.filter((p) => p.id !== id) });
      onShowToast(`Deleted project "${label}"`);
    } else if (kind === 'bank') {
      onUpdateStore({
        ...store,
        siteConfig: {
          ...store.siteConfig,
          bankAccounts: store.siteConfig.bankAccounts.filter((b) => b.id !== id),
        },
      });
      onShowToast(`Deleted bank account "${label}"`);
    } else if (kind === 'gateway') {
      onUpdateStore({
        ...store,
        siteConfig: {
          ...store.siteConfig,
          paymentGateways: store.siteConfig.paymentGateways.filter((g) => g.id !== id),
        },
      });
      onShowToast(`Deleted payment gateway "${label}"`);
    }
    setPendingDelete(null);
  };

  // ==================== PRODUCT FORM & DRAG-AND-DROP ====================
  const resetProductForm = () => {
    setEditingProductId(null);
    setPName('');
    setPCategory(availableCategories[0]?.id || 'sofas');
    setPPrice('');
    setPDimensions('');
    setPMaterial('');
    setPDescription('');
    setPImage('');
    setPFeatured(true);
    setPSections(['new-arrivals', 'all-products']);
    setShowProductForm(false);
  };

  const startNewProduct = (defaultSections: ProductSection[] = ['new-arrivals', 'all-products']) => {
    setEditingProductId(null);
    setPName('');
    setPCategory(availableCategories[0]?.id || 'sofas');
    setPPrice('');
    setPDimensions('');
    setPMaterial('');
    setPDescription('');
    setPImage('');
    setPFeatured(defaultSections.includes('new-arrivals'));
    setPSections(defaultSections);
    setShowProductForm(true);
  };

  const startEditProduct = (p: Product) => {
    setEditingProductId(p.id);
    setPName(p.name);
    setPCategory(
      availableCategories.some((c) => c.id === p.category)
        ? p.category
        : availableCategories[0]?.id || 'sofas'
    );
    setPPrice(String(p.price));
    setPDimensions(p.dimensions);
    setPMaterial(p.material);
    setPDescription(p.description);
    setPImage(p.image);
    setPFeatured(p.featured);
    setPSections(
      p.sections && p.sections.length
        ? p.sections
        : p.featured
        ? ['new-arrivals', 'all-products']
        : ['all-products']
    );
    setShowProductForm(true);
  };

  const toggleFormSection = (sec: ProductSection) => {
    setPSections((prev) =>
      prev.includes(sec) ? prev.filter((s) => s !== sec) : [...prev, sec]
    );
  };

  const uploadCompressedImageToBackend = async (
    dataUrl: string,
    fileName: string,
    folder: 'products' | 'categories' | 'projects'
  ): Promise<{ url: string; uploadedToCloud: boolean }> => {
    if (supabaseReady && adminToken) {
      const res = await uploadAdminImage({ dataUrl, fileName, folder }, adminToken);
      return { url: res.url, uploadedToCloud: true };
    }
    return { url: dataUrl, uploadedToCloud: false };
  };

  const processDroppedImageFile = async (file: File, targetSection?: ProductSection) => {
    if (!file.type.startsWith('image/')) {
      onShowToast('Please drop an image file (JPG, PNG, WebP)', 'error');
      return;
    }
    setUploadingImage(true);
    try {
      const dataUrl = await compressImageFile(file, 1000);
      let finalUrl = dataUrl;
      let uploadedToCloud = false;
      try {
        const uploaded = await uploadCompressedImageToBackend(dataUrl, file.name, 'products');
        finalUrl = uploaded.url;
        uploadedToCloud = uploaded.uploadedToCloud;
      } catch (err) {
        onShowToast(
          err instanceof Error
            ? `Backend image upload failed (${err.message}). Using local preview for now.`
            : 'Backend image upload failed. Using local preview for now.',
          'error'
        );
      }

      if (targetSection) {
        startNewProduct(Array.from(new Set<ProductSection>([targetSection, 'all-products'])));
        setPImage(finalUrl);
        setPName(file.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' '));
        onShowToast(
          uploadedToCloud
            ? `Uploaded to Supabase Storage & placed in ${SECTION_META.find((s) => s.id === targetSection)?.label}!`
            : `Photo dropped into ${SECTION_META.find((s) => s.id === targetSection)?.label}! Connect Supabase to sync globally.`,
          uploadedToCloud ? 'success' : 'info'
        );
      } else {
        setPImage(finalUrl);
        if (uploadedToCloud) {
          onShowToast('Product photo uploaded to Supabase Storage!');
        } else if (!supabaseReady) {
          onShowToast('Photo loaded locally. Connect Supabase so it shows globally on your deployed site.', 'info');
        }
      }
    } catch {
      onShowToast('Could not process dropped image', 'error');
    } finally {
      setUploadingImage(false);
    }
  };

  const handleSingleAssetUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    folder: 'categories' | 'projects',
    onDone: (url: string) => void
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      onShowToast('Please choose an image file (JPG, PNG, WebP)', 'error');
      return;
    }
    setUploadingImage(true);
    try {
      const dataUrl = await compressImageFile(file, 1000);
      try {
        const uploaded = await uploadCompressedImageToBackend(dataUrl, file.name, folder);
        onDone(uploaded.url);
        onShowToast(
          uploaded.uploadedToCloud
            ? 'Image uploaded to Supabase Storage!'
            : 'Image loaded locally. Connect Supabase to sync globally.',
          uploaded.uploadedToCloud ? 'success' : 'info'
        );
      } catch (err) {
        onDone(dataUrl);
        onShowToast(
          err instanceof Error
            ? `Backend upload failed (${err.message}). Using local preview.`
            : 'Backend upload failed. Using local preview.',
          'error'
        );
      }
    } catch {
      onShowToast('Could not process image file', 'error');
    } finally {
      setUploadingImage(false);
    }
  };

  const handleProductImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    await processDroppedImageFile(file);
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    const numericPrice = Number(pPrice) || 0;
    if (!pName.trim() || numericPrice <= 0) {
      onShowToast('Please provide a valid product name and price', 'error');
      return;
    }
    const chosenCat =
      availableCategories.find((c) => c.id === pCategory) || availableCategories[0];
    if (!chosenCat) {
      onShowToast('Please select a category for this product', 'error');
      return;
    }

    let finalImageUrl = pImage.trim() || FALLBACK_IMG;
    if (finalImageUrl.startsWith('data:image/') && supabaseReady && adminToken) {
      setUploadingImage(true);
      try {
        const uploaded = await uploadCompressedImageToBackend(
          finalImageUrl,
          pName.trim() || 'product',
          'products'
        );
        finalImageUrl = uploaded.url;
      } catch (err) {
        onShowToast(
          err instanceof Error
            ? `Image upload failed (${err.message}). Saving product with inline image.`
            : 'Image upload failed. Saving product with inline image.',
          'error'
        );
      } finally {
        setUploadingImage(false);
      }
    }

    const nextCategories = store.categories.some((c) => c.id === chosenCat.id)
      ? store.categories
      : [...store.categories, chosenCat];
    const finalSections: ProductSection[] =
      pSections.length > 0 ? pSections : ['all-products'];
    const productObj: Product = {
      id: editingProductId || 'p' + Date.now(),
      name: pName.trim(),
      category: chosenCat.id,
      price: numericPrice,
      featured: pFeatured || finalSections.includes('new-arrivals'),
      sections: finalSections,
      dimensions: pDimensions.trim() || 'Standard / Customisable',
      material: pMaterial.trim() || 'Kiln-dried Nigerian hardwood',
      description: pDescription.trim() || 'Handcrafted by Norvik Furniture & Interiors.',
      image: finalImageUrl,
    };

    const nextProducts = editingProductId
      ? store.products.map((p) => (p.id === editingProductId ? productObj : p))
      : [productObj, ...store.products];

    onUpdateStore({ ...store, categories: nextCategories, products: nextProducts });
    onShowToast(
      editingProductId
        ? 'Product updated!'
        : `Product published under "${chosenCat.name}"!`
    );
    resetProductForm();
  };

  const assignProductToSection = (productId: string, sectionId: ProductSection) => {
    const nextProducts = store.products.map((p) => {
      if (p.id !== productId) return p;
      const existing = p.sections || (p.featured ? ['new-arrivals', 'all-products'] : ['all-products']);
      if (existing.includes(sectionId)) return p;
      const nextSec = [...existing, sectionId];
      return {
        ...p,
        sections: nextSec,
        featured: p.featured || sectionId === 'new-arrivals',
      };
    });
    onUpdateStore({ ...store, products: nextProducts });
    const pNameFound = store.products.find((p) => p.id === productId)?.name || 'Product';
    const secLabel = SECTION_META.find((s) => s.id === sectionId)?.label || sectionId;
    onShowToast(`"${pNameFound}" added to ${secLabel}`);
  };

  const removeProductFromSection = (productId: string, sectionId: ProductSection) => {
    const nextProducts = store.products.map((p) => {
      if (p.id !== productId) return p;
      const existing = p.sections || (p.featured ? ['new-arrivals', 'all-products'] : ['all-products']);
      const nextSec = existing.filter((s) => s !== sectionId);
      return {
        ...p,
        sections: nextSec,
        featured: sectionId === 'new-arrivals' ? false : p.featured,
      };
    });
    onUpdateStore({ ...store, products: nextProducts });
    onShowToast('Removed product from section');
  };

  const handleToggleFeatured = (id: string) => {
    onUpdateStore({
      ...store,
      products: store.products.map((p) => {
        if (p.id !== id) return p;
        const nextFeat = !p.featured;
        const existing = p.sections || ['all-products'];
        const nextSections = nextFeat
          ? Array.from(new Set<ProductSection>([...existing, 'new-arrivals']))
          : existing.filter((s) => s !== 'new-arrivals');
        return { ...p, featured: nextFeat, sections: nextSections };
      }),
    });
    onShowToast('Featured status updated');
  };

  // ==================== CATEGORIES & PROJECTS ====================
  const handleAddCategory = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cName.trim()) return;
    const id = cName
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
    const finalId = id || 'cat-' + Date.now();
    if (store.categories.some((c) => c.id === finalId)) {
      onShowToast('A category with that name already exists.', 'info');
      return;
    }
    const newCat: Category = {
      id: finalId,
      name: cName.trim(),
      image: cImage.trim() || FALLBACK_IMG,
    };
    onUpdateStore({ ...store, categories: [...store.categories, newCat] });
    setCName('');
    setCImage('');
    onShowToast('Category created!');
  };

  const handleAddLuxuryPreset = (preset: Category) => {
    if (store.categories.some((c) => c.id === preset.id)) {
      onShowToast(`"${preset.name}" is already in your categories.`, 'info');
      return;
    }
    onUpdateStore({ ...store, categories: [...store.categories, preset] });
    onShowToast(`"${preset.name}" category added!`);
  };

  const handleAddAllLuxuryPresets = () => {
    const existingIds = new Set(store.categories.map((c) => c.id));
    const missing = LUXURY_INTERIOR_CATEGORIES.filter((c) => !existingIds.has(c.id));
    if (!missing.length) {
      onShowToast('All luxury interior categories are already added.', 'info');
      return;
    }
    onUpdateStore({ ...store, categories: [...store.categories, ...missing] });
    onShowToast(`Added ${missing.length} luxury interior categories!`);
  };

  const handleAddProject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!projTitle.trim()) return;
    const newProj: Project = {
      id: 'proj-' + Date.now(),
      title: projTitle.trim(),
      location: projLocation.trim() || 'Lagos, Nigeria',
      category: projCategory.trim() || 'Residential Interior',
      image: projImage.trim() || FALLBACK_IMG,
      summary: projSummary.trim() || 'Bespoke furniture & interior installation.',
    };
    onUpdateStore({ ...store, projects: [newProj, ...store.projects] });
    setProjTitle('');
    setProjLocation('');
    setProjImage('');
    setProjSummary('');
    onShowToast('Project added to portfolio!');
  };

  // ==================== ORDERS & PAYMENT CONFIRMATION & PRODUCT STATE ====================
  const handleConfirmOrderPayment = (orderId: string) => {
    onUpdateStore({
      ...store,
      orders: store.orders.map((o) => {
        if (o.id !== orderId) return o;
        return {
          ...o,
          paymentStatus: 'Confirmed',
          status: o.status === 'Pending' ? 'In Production' : o.status,
          items: o.items.map((it) => ({
            ...it,
            itemState:
              !it.itemState || it.itemState === 'Payment Submitted'
                ? 'Payment Confirmed'
                : it.itemState,
          })),
        };
      }),
    });
    onShowToast(`Payment confirmed for ${orderId}! You can now update each product's tracking state.`);
  };

  const handleOrderStatusChange = (orderId: string, status: OrderStatus) => {
    onUpdateStore({
      ...store,
      orders: store.orders.map((o) => (o.id === orderId ? { ...o, status } : o)),
    });
    onShowToast(`Order ${orderId} marked ${status}`);
  };

  const handleProductItemStateChange = (orderId: string, itemIdx: number, nextState: ProductTrackState) => {
    onUpdateStore({
      ...store,
      orders: store.orders.map((o) => {
        if (o.id !== orderId) return o;
        const nextItems = o.items.map((it, idx) =>
          idx === itemIdx ? { ...it, itemState: nextState } : it
        );
        return { ...o, items: nextItems };
      }),
    });
    onShowToast(`Updated product tracking state to "${nextState}"`);
  };

  // ==================== ACCOUNTS & RECOVERY ====================
  const handleUnlockAccount = (accountId: string) => {
    onUpdateStore({
      ...store,
      accounts: store.accounts.map((a) =>
        a.id === accountId ? { ...a, failedAttempts: 0, lockedUntil: undefined } : a
      ),
    });
    onShowToast('Customer account unlocked');
  };

  const handleResendRecoveryPin = (accountId: string) => {
    const acc = store.accounts.find((a) => a.id === accountId);
    if (!acc) return;
    const pin = store.siteConfig.recoveryPin || DEFAULT_RECOVERY_PIN;
    const msg: RecoveryMessage = {
      id: 'REC-' + Math.floor(10000 + Math.random() * 90000),
      accountId: acc.id,
      email: acc.email,
      customerName: acc.name,
      pin,
      message: `NORVIK Admin Security Desk sent recovery PIN "${pin}" to ${acc.email}.`,
      createdAt: new Date().toISOString(),
      used: false,
    };
    onUpdateStore({
      ...store,
      recoveryMessages: [msg, ...store.recoveryMessages],
    });
    onShowToast(`Recovery PIN ${pin} dispatched to ${acc.email}`);
  };

  // ==================== PAYMENT ACCOUNTS & GATEWAYS ====================
  const handleAddBankAccount = (e: React.FormEvent) => {
    e.preventDefault();
    if (!bankName.trim() || !accountName.trim() || !accountNumber.trim()) {
      onShowToast('Please fill Bank Name, Account Name, and Account Number', 'error');
      return;
    }
    const newBank: BankAccount = {
      id: 'bank-' + Date.now(),
      bankName: bankName.trim(),
      accountName: accountName.trim(),
      accountNumber: accountNumber.trim(),
      instructions: bankInstructions.trim() || undefined,
      active: true,
    };
    onUpdateStore({
      ...store,
      siteConfig: {
        ...store.siteConfig,
        bankAccounts: [newBank, ...(store.siteConfig.bankAccounts || [])],
      },
    });
    setBankName('');
    setAccountName('');
    setAccountNumber('');
    setBankInstructions('');
    onShowToast('Bank payment account added!');
  };

  const handleToggleBankActive = (id: string) => {
    onUpdateStore({
      ...store,
      siteConfig: {
        ...store.siteConfig,
        bankAccounts: store.siteConfig.bankAccounts.map((b) =>
          b.id === id ? { ...b, active: !b.active } : b
        ),
      },
    });
  };

  const handleAddGateway = (e: React.FormEvent) => {
    e.preventDefault();
    const safeUrl = sanitizeExternalUrl(gwLink);
    if (!gwName.trim() || !safeUrl) {
      onShowToast('Enter a valid Gateway Name and https:// Payment Link URL', 'error');
      return;
    }
    const newGw: PaymentGateway = {
      id: 'gw-' + Date.now(),
      name: gwName.trim(),
      paymentLink: safeUrl,
      instructions: gwInstructions.trim() || undefined,
      active: true,
    };
    onUpdateStore({
      ...store,
      siteConfig: {
        ...store.siteConfig,
        paymentGateways: [newGw, ...(store.siteConfig.paymentGateways || [])],
      },
    });
    setGwName('');
    setGwLink('');
    setGwInstructions('');
    onShowToast('Payment gateway added!');
  };

  const handleToggleGatewayActive = (id: string) => {
    onUpdateStore({
      ...store,
      siteConfig: {
        ...store.siteConfig,
        paymentGateways: store.siteConfig.paymentGateways.map((g) =>
          g.id === id ? { ...g, active: !g.active } : g
        ),
      },
    });
  };

  const handleSaveRecoveryPin = (e: React.FormEvent) => {
    e.preventDefault();
    if (!recoveryPinInput.trim()) return;
    onUpdateStore({
      ...store,
      siteConfig: {
        ...store.siteConfig,
        recoveryPin: recoveryPinInput.trim(),
      },
    });
    onShowToast(`Recovery PIN updated to "${recoveryPinInput.trim()}"`);
  };

  // ==================== CUSTOM REQUESTS & SETTINGS ====================
  const handleRequestStatusChange = (
    reqId: string,
    status: 'New' | 'Quoted' | 'In Progress' | 'Completed'
  ) => {
    onUpdateStore({
      ...store,
      customRequests: store.customRequests.map((r) => (r.id === reqId ? { ...r, status } : r)),
    });
    onShowToast(`Request ${reqId} marked ${status}`);
  };

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateStore({
      ...store,
      siteConfig: {
        ...store.siteConfig,
        phone: cfgPhone.trim(),
        whatsapp: cfgWhatsapp.trim(),
        hours: cfgHours.trim(),
        slogan: cfgSlogan.trim(),
        footerSlogan: cfgFooterSlogan.trim(),
        address: cfgAddress.trim(),
        email: cfgEmail.trim(),
        craftsmanshipTitle: cfgCraftTitle.trim(),
        craftsmanshipDesc: cfgCraftDesc.trim(),
      },
    });
    onShowToast('Storefront configuration saved!');
  };

  const handleResetDefaults = () => {
    const fresh = deepClone(DEFAULT_DATA);
    onUpdateStore(fresh);
    setConfirmReset(false);
    onShowToast('Catalog reset to Norvik defaults', 'info');
  };

  const handleDownloadSubscribersCsv = () => {
    const rows = [
      ['Email', 'Subscribed At'],
      ...store.subscribers.map((s) => [s.email, s.subscribedAt]),
    ];
    const csv = rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'norvik-subscribers.csv';
    link.click();
    URL.revokeObjectURL(url);
    onShowToast('Subscribers CSV exported');
  };

  const sidebarGroups: Array<{
    section: string;
    items: Array<{ key: AdminTab; label: string; icon: React.ReactNode; count?: number }>;
  }> = [
    {
      section: 'Workspace',
      items: [
        { key: 'overview', label: 'Overview', icon: <LayoutDashboard className="w-4 h-4" /> },
      ],
    },
    {
      section: 'Commerce',
      items: [
        { key: 'products', label: 'Products & Sections', icon: <Package className="w-4 h-4" />, count: store.products.length },
        { key: 'categories', label: 'Categories', icon: <FolderTree className="w-4 h-4" />, count: store.categories.length },
        { key: 'orders', label: 'Orders & Tracking', icon: <ShoppingBag className="w-4 h-4" />, count: store.orders.length },
        { key: 'requests', label: 'Custom Orders', icon: <PenTool className="w-4 h-4" />, count: store.customRequests.length },
      ],
    },
    {
      section: 'Clients & Finance',
      items: [
        { key: 'accounts', label: 'Accounts & Recovery', icon: <Users className="w-4 h-4" />, count: store.accounts.length },
        { key: 'payments', label: 'Payment Setup', icon: <Landmark className="w-4 h-4" /> },
      ],
    },
    {
      section: 'Showroom & Growth',
      items: [
        { key: 'projects', label: 'Projects', icon: <Briefcase className="w-4 h-4" />, count: store.projects.length },
        { key: 'subscribers', label: 'Subscribers', icon: <Mail className="w-4 h-4" />, count: store.subscribers.length },
      ],
    },
    {
      section: 'System',
      items: [
        { key: 'settings', label: 'Site Settings', icon: <Settings className="w-4 h-4" /> },
      ],
    },
  ];

  const activeLabel =
    sidebarGroups.flatMap((g) => g.items).find((item) => item.key === activeTab)?.label || 'Overview';

  const statusBadgeClass = (status: string) => {
    if (status === 'Delivered' || status === 'Completed' || status === 'Confirmed')
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    if (status === 'In Production' || status === 'In Progress' || status === 'Out for Delivery' || status === 'Quoted' || status === 'Awaiting Confirmation')
      return 'bg-amber-50 text-amber-700 border-amber-200';
    if (status === 'Cancelled') return 'bg-red-50 text-red-700 border-red-200';
    return 'bg-slate-100 text-slate-700 border-slate-200';
  };

  return (
    <div
      onClick={(e) => e.target === e.currentTarget && onClose()}
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 lg:p-6 bg-slate-950/75 backdrop-blur-sm"
    >
      <div className="modal-fade relative w-full max-w-[1360px] h-[92vh] bg-white rounded-2xl border border-slate-200 shadow-[0_32px_90px_rgba(0,0,0,0.45)] overflow-hidden flex">
        {/* ==================== LEFT-HAND SAAS SIDEBAR ==================== */}
        <aside
          className={`${
            mobileSidebarOpen ? 'fixed inset-y-0 left-0 z-50 flex' : 'hidden md:flex'
          } w-64 shrink-0 bg-[#0F172A] text-slate-300 flex-col justify-between border-r border-slate-800`}
        >
          <div className="flex flex-col min-h-0 flex-1">
            <div className="h-16 px-5 border-b border-slate-800/80 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-[#1E3F39] text-white flex items-center justify-center font-bold text-sm shrink-0">
                  N
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-bold text-white truncate tracking-tight">NORVIK Studio</div>
                  <div className="text-[11px] text-slate-400 truncate">Operations Console</div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMobileSidebarOpen(false)}
                className="md:hidden text-slate-400 hover:text-white p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
              {sidebarGroups.map((group) => (
                <div key={group.section} className="space-y-1">
                  <div className="px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    {group.section}
                  </div>
                  {group.items.map((item) => {
                    const active = activeTab === item.key;
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => {
                          setActiveTab(item.key);
                          setAdminSearch('');
                          setMobileSidebarOpen(false);
                        }}
                        className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium whitespace-nowrap transition ${
                          active
                            ? 'bg-[#1E3F39] text-white shadow-sm'
                            : 'text-slate-300 hover:bg-slate-800/70 hover:text-white'
                        }`}
                      >
                        <span className="flex items-center gap-2.5 truncate">
                          {item.icon}
                          <span className="truncate">{item.label}</span>
                        </span>
                        {item.count !== undefined && (
                          <span
                            className={`text-[11px] font-mono tabular-nums px-1.5 py-0.5 rounded ${
                              active ? 'bg-white/15 text-white' : 'text-slate-400'
                            }`}
                          >
                            {item.count}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              ))}
            </nav>
          </div>

          <div className="p-3 border-t border-slate-800/80 space-y-2 bg-[#0B1120]">
            <div className="px-2.5 py-2 flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-full bg-slate-800 text-white flex items-center justify-center text-xs font-bold shrink-0">
                AD
              </div>
              <div className="min-w-0">
                <div className="text-xs font-semibold text-white truncate">Norvik Admin</div>
                <div className="text-[11px] text-slate-400 truncate">{store.siteConfig.email}</div>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {onLogout && (
                <button
                  type="button"
                  onClick={onLogout}
                  className="flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-md bg-slate-800/80 hover:bg-slate-800 text-[11px] font-medium text-slate-300 transition"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Lock</span>
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                className={`${
                  onLogout ? '' : 'col-span-2'
                } flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-md bg-slate-800/80 hover:bg-slate-800 text-[11px] font-medium text-slate-200 transition`}
              >
                <span>Storefront</span>
              </button>
            </div>
          </div>
        </aside>

        {/* ==================== MAIN SAAS VIEWPORT ==================== */}
        <div className="flex-1 flex flex-col min-w-0 bg-[#F8FAFC] overflow-hidden">
          <header className="h-16 bg-white border-b border-slate-200 px-5 sm:px-6 flex items-center justify-between gap-4 shrink-0">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileSidebarOpen(true)}
                aria-label="Open sidebar"
                className="md:hidden p-2 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50"
              >
                <Menu className="w-4 h-4" />
              </button>
              <div className="flex items-center gap-2 text-xs sm:text-sm min-w-0">
                <span className="text-slate-400 font-medium hidden sm:inline">Norvik Console</span>
                <span className="text-slate-300 hidden sm:inline">/</span>
                <h2 className="font-bold text-slate-900 truncate">{activeLabel}</h2>
              </div>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              {(activeTab === 'products' || activeTab === 'orders' || activeTab === 'accounts') && (
                <div className="relative hidden sm:block">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={adminSearch}
                    onChange={(e) => setAdminSearch(e.target.value)}
                    placeholder={`Filter ${activeLabel.toLowerCase()}...`}
                    className="pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-800 focus:outline-none focus:border-[#1E3F39] focus:bg-white w-48"
                  />
                </div>
              )}

              {activeTab === 'products' && (
                <button
                  type="button"
                  onClick={() => startNewProduct(['new-arrivals', 'all-products'])}
                  className="inline-flex items-center gap-1.5 bg-[#0F172A] hover:bg-gold-500 hover:text-onyx-900 text-white text-xs font-semibold px-3.5 py-2 rounded-lg transition whitespace-nowrap shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Product</span>
                </button>
              )}

              {activeTab === 'subscribers' && store.subscribers.length > 0 && (
                <button
                  type="button"
                  onClick={handleDownloadSubscribersCsv}
                  className="inline-flex items-center gap-1.5 bg-white hover:bg-gold-500 hover:text-onyx-900 border border-slate-200 text-slate-700 text-xs font-semibold px-3.5 py-2 rounded-lg transition whitespace-nowrap shrink-0"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download CSV</span>
                </button>
              )}

              <button
                type="button"
                onClick={onClose}
                aria-label="Close console"
                className="p-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </header>

          {/* Scrollable Workspace Content */}
          <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-6">
            {/* -------------------- 1. OVERVIEW -------------------- */}
            {activeTab === 'overview' && (
              <div className="space-y-6">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
                    <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                      <span>Order Revenue</span>
                      <ShoppingBag className="w-4 h-4 text-[#1E3F39]" />
                    </div>
                    <div className="text-2xl font-bold text-slate-900 tabular-nums font-mono">
                      {formatNaira(metrics.orderRevenue)}
                    </div>
                    <div className="text-[11px] text-slate-500 tabular-nums">
                      {store.orders.length} orders &middot; {metrics.pendingOrders} active
                    </div>
                  </div>

                  <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
                    <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                      <span>Catalog Pieces</span>
                      <Package className="w-4 h-4 text-[#1E3F39]" />
                    </div>
                    <div className="text-2xl font-bold text-slate-900 tabular-nums font-mono">
                      {store.products.length}
                    </div>
                    <div className="text-[11px] text-slate-500 tabular-nums">
                      Avg price {formatNaira(metrics.avgProductPrice)} &middot; {store.categories.length} categories
                    </div>
                  </div>

                  <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
                    <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                      <span>Client Accounts</span>
                      <Users className="w-4 h-4 text-[#1E3F39]" />
                    </div>
                    <div className="text-2xl font-bold text-slate-900 tabular-nums font-mono">
                      {store.accounts.length}
                    </div>
                    <div className="text-[11px] text-slate-500 tabular-nums">
                      {store.recoveryMessages.length} password recovery logs
                    </div>
                  </div>

                  <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
                    <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                      <span>Custom Design Leads</span>
                      <PenTool className="w-4 h-4 text-[#1E3F39]" />
                    </div>
                    <div className="text-2xl font-bold text-slate-900 tabular-nums font-mono">
                      {store.customRequests.length}
                    </div>
                    <div className="text-[11px] text-slate-500 tabular-nums">
                      {metrics.openCustomRequests} open requests in pipeline
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                  <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
                    <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
                      <h3 className="text-sm font-bold text-slate-900">Recent Customer Orders</h3>
                      <button
                        type="button"
                        onClick={() => setActiveTab('orders')}
                        className="text-xs font-semibold text-[#1E3F39] hover:text-gold-600 hover:underline"
                      >
                        Manage Orders &rarr;
                      </button>
                    </div>
                    {store.orders.length === 0 ? (
                      <div className="p-8 text-center space-y-2">
                        <p className="text-sm font-semibold text-slate-800">No orders placed yet</p>
                        <p className="text-xs text-slate-500">
                          Orders submitted after payment appear here for confirmation &amp; product tracking updates.
                        </p>
                      </div>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                          <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
                            <tr>
                              <th className="px-4 py-2.5 font-semibold">Order ID</th>
                              <th className="px-4 py-2.5 font-semibold">Customer</th>
                              <th className="px-4 py-2.5 font-semibold">Payment</th>
                              <th className="px-4 py-2.5 font-semibold text-right">Total</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {store.orders.slice(0, 5).map((o) => (
                              <tr key={o.id} className="hover:bg-slate-50/70">
                                <td className="px-4 py-3 font-mono font-semibold text-slate-900">{o.id}</td>
                                <td className="px-4 py-3 text-slate-700">{o.customerName}</td>
                                <td className="px-4 py-3">
                                  <span
                                    className={`inline-block px-2 py-0.5 rounded border text-[11px] font-medium ${statusBadgeClass(
                                      o.paymentStatus || o.status
                                    )}`}
                                  >
                                    {o.paymentStatus || o.status}
                                  </span>
                                </td>
                                <td className="px-4 py-3 text-right font-mono font-semibold text-slate-900 tabular-nums">
                                  {formatNaira(o.total)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>

                  <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-bold text-slate-900">Catalog Coverage</h3>
                      <button
                        type="button"
                        onClick={() => {
                          setActiveTab('products');
                          startNewProduct(['new-arrivals', 'all-products']);
                        }}
                        className="text-xs font-semibold text-[#1E3F39] hover:text-gold-600 hover:underline"
                      >
                        + Drag &amp; Drop Piece
                      </button>
                    </div>
                    <div className="space-y-3">
                      {store.categories.map((cat) => {
                        const count = store.products.filter((p) => p.category === cat.id).length;
                        const pct = store.products.length
                          ? Math.round((count / store.products.length) * 100)
                          : 0;
                        return (
                          <div key={cat.id} className="space-y-1">
                            <div className="flex justify-between text-xs">
                              <span className="font-medium text-slate-700">{cat.name}</span>
                              <span className="font-mono text-slate-500 tabular-nums">
                                {count} items ({pct}%)
                              </span>
                            </div>
                            <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                              <div className="h-full bg-[#1E3F39] rounded-full" style={{ width: `${pct}%` }} />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* -------------------- 2. PRODUCTS & DRAG-AND-DROP WEBSITE SECTIONS -------------------- */}
            {activeTab === 'products' && (
              <div className="space-y-6">
                {showProductForm && (
                  <form
                    onSubmit={handleSaveProduct}
                    className="bg-white border border-slate-200 rounded-xl p-5 space-y-4 text-xs"
                  >
                    <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                      <h3 className="text-sm font-bold text-slate-900">
                        {editingProductId ? 'Edit Furniture Item' : 'Upload & Place Furniture Item'}
                      </h3>
                      <button
                        type="button"
                        onClick={resetProductForm}
                        className="text-slate-500 hover:text-slate-900 font-medium"
                      >
                        Cancel
                      </button>
                    </div>

                    {/* Drag & Drop Photo Zone */}
                    <div
                      onDragOver={(e) => {
                        e.preventDefault();
                        setIsDraggingImage(true);
                      }}
                      onDragLeave={() => setIsDraggingImage(false)}
                      onDrop={async (e) => {
                        e.preventDefault();
                        setIsDraggingImage(false);
                        const file = e.dataTransfer.files?.[0];
                        if (file) await processDroppedImageFile(file);
                      }}
                      className={`border-2 border-dashed rounded-xl p-5 transition flex flex-col sm:flex-row items-center justify-between gap-4 ${
                        isDraggingImage
                          ? 'border-gold-500 bg-amber-50/70'
                          : 'border-slate-300 bg-slate-50 hover:border-slate-400'
                      }`}
                    >
                      <div className="flex items-center gap-3.5">
                        {pImage ? (
                          <img
                            src={pImage}
                            alt="Preview"
                            onError={handleImgFallback}
                            className="w-16 h-16 rounded-lg object-cover border border-slate-200 bg-white shrink-0"
                          />
                        ) : (
                          <div className="w-14 h-14 rounded-lg bg-slate-200/80 text-slate-600 flex items-center justify-center shrink-0">
                            <UploadCloud className="w-6 h-6" />
                          </div>
                        )}
                        <div>
                          <div className="font-bold text-slate-900 text-xs sm:text-sm">
                            {uploadingImage
                              ? 'Uploading image to backend...'
                              : 'Drag & Drop Product Photo Here'}
                          </div>
                          <p className="text-[11px] text-slate-500 mt-0.5">
                            {supabaseReady
                              ? 'Uploads directly to Supabase Storage so photos appear globally on your deployed website.'
                              : 'Local preview mode: connect Supabase so uploaded photos sync to your deployed website.'}
                          </p>
                        </div>
                      </div>
                      <label className={`cursor-pointer bg-[#0F172A] hover:bg-gold-500 hover:text-onyx-900 text-white px-4 py-2 rounded-lg font-semibold whitespace-nowrap transition shrink-0 ${uploadingImage ? 'opacity-60 pointer-events-none' : ''}`}>
                        {uploadingImage ? 'Uploading...' : 'Browse Image'}
                        <input
                          type="file"
                          accept="image/*"
                          disabled={uploadingImage}
                          onChange={handleProductImageUpload}
                          className="hidden"
                        />
                      </label>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                      <div>
                        <label className="block font-semibold text-slate-700 mb-1">Product Name *</label>
                        <input
                          type="text"
                          required
                          value={pName}
                          onChange={(e) => setPName(e.target.value)}
                          placeholder="e.g. Royal 3-Seater Sofa"
                          className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:border-[#1E3F39]"
                        />
                      </div>
                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <label htmlFor="admin-product-category" className="block font-semibold text-slate-700">
                            Category *
                          </label>
                          <button
                            type="button"
                            onClick={() => setActiveTab('categories')}
                            className="text-[11px] font-medium text-amber-700 hover:underline"
                          >
                            + Manage Categories
                          </button>
                        </div>
                        <select
                          id="admin-product-category"
                          required
                          value={
                            availableCategories.some((c) => c.id === pCategory)
                              ? pCategory
                              : availableCategories[0]?.id || ''
                          }
                          onChange={(e) => setPCategory(e.target.value)}
                          className="w-full px-3 py-2 bg-white text-slate-900 border border-slate-300 rounded-lg focus:outline-none focus:border-[#1E3F39]"
                        >
                          {availableCategories.map((c) => (
                            <option key={c.id} value={c.id} className="text-slate-900 bg-white">
                              {c.name}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block font-semibold text-slate-700 mb-1">Price (₦) *</label>
                        <input
                          type="number"
                          required
                          value={pPrice}
                          onChange={(e) => setPPrice(e.target.value)}
                          placeholder="450000"
                          className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono focus:outline-none focus:border-[#1E3F39]"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-slate-700 mb-1">Dimensions</label>
                        <input
                          type="text"
                          value={pDimensions}
                          onChange={(e) => setPDimensions(e.target.value)}
                          placeholder="230cm × 95cm × 82cm"
                          className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:border-[#1E3F39]"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-slate-700 mb-1">Materials</label>
                        <input
                          type="text"
                          value={pMaterial}
                          onChange={(e) => setPMaterial(e.target.value)}
                          placeholder="Kiln-dried hardwood, linen"
                          className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:border-[#1E3F39]"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-slate-700 mb-1">Or Paste Image URL</label>
                        <input
                          type="text"
                          value={pImage}
                          onChange={(e) => setPImage(e.target.value)}
                          placeholder="https://..."
                          className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:border-[#1E3F39]"
                        />
                      </div>
                    </div>

                    {/* Quick Visual Category Picker */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <label className="block font-semibold text-slate-700">
                          Choose Product Category
                        </label>
                        <span className="text-[11px] text-slate-500">
                          Selected:{' '}
                          <strong className="text-slate-900">
                            {availableCategories.find((c) => c.id === pCategory)?.name ||
                              availableCategories[0]?.name ||
                              'None'}
                          </strong>
                        </span>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
                        {availableCategories.map((c) => {
                          const active =
                            (availableCategories.some((cat) => cat.id === pCategory)
                              ? pCategory
                              : availableCategories[0]?.id) === c.id;
                          return (
                            <button
                              key={c.id}
                              type="button"
                              onClick={() => setPCategory(c.id)}
                              className={`flex items-center gap-2 p-2 rounded-lg border text-left transition ${
                                active
                                  ? 'bg-[#0F172A] text-white border-[#0F172A] shadow-sm'
                                  : 'bg-slate-50 text-slate-800 border-slate-200 hover:border-amber-500 hover:bg-amber-50/40'
                              }`}
                            >
                              <img
                                src={c.image}
                                alt={c.name}
                                referrerPolicy="no-referrer"
                                onError={handleImgFallback}
                                className="w-7 h-7 rounded object-cover bg-slate-200 shrink-0"
                              />
                              <span className="text-[11px] font-semibold truncate flex-1">{c.name}</span>
                              {active && <span className="text-[11px] shrink-0">✓</span>}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Website Section Target Assignment */}
                    <div className="space-y-2">
                      <label className="block font-semibold text-slate-700">
                        Display in Website Sections
                      </label>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {SECTION_META.map((sec) => {
                          const selected = pSections.includes(sec.id);
                          return (
                            <button
                              key={sec.id}
                              type="button"
                              onClick={() => toggleFormSection(sec.id)}
                              className={`p-2.5 rounded-lg border text-left transition ${
                                selected
                                  ? 'bg-[#0F172A] text-white border-[#0F172A]'
                                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-slate-400'
                              }`}
                            >
                              <div className="font-bold flex items-center justify-between">
                                <span>{sec.label}</span>
                                <span>{selected ? '✓' : '+'}</span>
                              </div>
                              <div className={`text-[10px] mt-0.5 ${selected ? 'text-slate-300' : 'text-slate-500'}`}>
                                {sec.desc}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <textarea
                      rows={2}
                      value={pDescription}
                      onChange={(e) => setPDescription(e.target.value)}
                      placeholder="Product description..."
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:border-[#1E3F39]"
                    />

                    <div className="flex justify-end gap-2 pt-1">
                      <button
                        type="button"
                        onClick={resetProductForm}
                        className="px-4 py-2 border border-slate-300 rounded-lg text-slate-700 font-semibold hover:bg-slate-50"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        className="px-5 py-2 bg-[#0F172A] hover:bg-gold-500 hover:text-onyx-900 text-white rounded-lg font-semibold transition"
                      >
                        {editingProductId ? 'Save Changes' : 'Publish Product'}
                      </button>
                    </div>
                  </form>
                )}

                {/* Interactive Drag & Drop Website Section Boards */}
                <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-bold text-slate-900">
                        Drag &amp; Drop Products or Photos into Website Sections
                      </h3>
                      <p className="text-[11px] text-slate-500">
                        Drag any product row below—or drag an image file from your device—directly into a storefront section card.
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                    {SECTION_META.map((sec) => {
                      const itemsInSection = store.products.filter((p) =>
                        p.sections
                          ? p.sections.includes(sec.id)
                          : sec.id === 'all-products' || (sec.id === 'new-arrivals' && p.featured)
                      );
                      const isTarget = dragOverSection === sec.id;
                      return (
                        <div
                          key={sec.id}
                          onDragOver={(e) => {
                            e.preventDefault();
                            setDragOverSection(sec.id);
                          }}
                          onDragLeave={() => setDragOverSection(null)}
                          onDrop={async (e) => {
                            e.preventDefault();
                            setDragOverSection(null);
                            if (draggedProductId) {
                              assignProductToSection(draggedProductId, sec.id);
                              setDraggedProductId(null);
                              return;
                            }
                            const droppedFile = e.dataTransfer.files?.[0];
                            if (droppedFile) {
                              await processDroppedImageFile(droppedFile, sec.id);
                            }
                          }}
                          className={`rounded-xl border-2 border-dashed p-3.5 space-y-2.5 transition min-h-[140px] ${
                            isTarget
                              ? 'border-gold-500 bg-amber-50/70'
                              : 'border-slate-200 bg-slate-50/70'
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <div>
                              <div className="text-xs font-bold text-slate-900">{sec.label}</div>
                              <div className="text-[10px] text-slate-500">{sec.desc}</div>
                            </div>
                            <span className="text-[11px] font-mono font-semibold bg-white border border-slate-200 px-2 py-0.5 rounded">
                              {itemsInSection.length}
                            </span>
                          </div>

                          <div className="flex flex-wrap gap-1.5">
                            {itemsInSection.map((item) => (
                              <div
                                key={item.id}
                                className="inline-flex items-center gap-1.5 bg-white border border-slate-200 rounded-lg px-2 py-1 text-[11px] font-medium text-slate-800 max-w-full"
                              >
                                <span className="truncate max-w-[110px]">{item.name}</span>
                                <button
                                  type="button"
                                  onClick={() => removeProductFromSection(item.id, sec.id)}
                                  title={`Remove from ${sec.label}`}
                                  className="text-slate-400 hover:text-red-600"
                                >
                                  &times;
                                </button>
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Draggable Product Table */}
                <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
                        <tr>
                          <th className="px-4 py-3 font-semibold">Piece (Drag into sections above)</th>
                          <th className="px-4 py-3 font-semibold">Category</th>
                          <th className="px-4 py-3 font-semibold">Sections</th>
                          <th className="px-4 py-3 font-semibold text-right">Price</th>
                          <th className="px-4 py-3 font-semibold text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {filteredProducts.map((p) => {
                          const pSecs = p.sections || (p.featured ? ['new-arrivals', 'all-products'] : ['all-products']);
                          return (
                            <tr
                              key={p.id}
                              draggable
                              onDragStart={() => setDraggedProductId(p.id)}
                              onDragEnd={() => setDraggedProductId(null)}
                              className="hover:bg-slate-50/70 cursor-grab active:cursor-grabbing"
                            >
                              <td className="px-4 py-3">
                                <div className="flex items-center gap-2.5 min-w-[200px]">
                                  <GripVertical className="w-4 h-4 text-slate-300 shrink-0" />
                                  <img
                                    src={p.image}
                                    alt={p.name}
                                    referrerPolicy="no-referrer"
                                    onError={handleImgFallback}
                                    className="w-10 h-10 rounded-lg object-cover bg-slate-100 shrink-0"
                                  />
                                  <div className="min-w-0">
                                    <div className="font-semibold text-slate-900 truncate">{p.name}</div>
                                    <div className="text-[11px] text-slate-400 font-mono">{p.id}</div>
                                  </div>
                                </div>
                              </td>
                              <td className="px-4 py-3 text-slate-600">
                                {store.categories.find((c) => c.id === p.category)?.name || p.category}
                              </td>
                              <td className="px-4 py-3">
                                <div className="flex flex-wrap gap-1">
                                  <button
                                    type="button"
                                    onClick={() => handleToggleFeatured(p.id)}
                                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[10px] font-medium transition ${
                                      p.featured
                                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                        : 'bg-slate-50 text-slate-500 border-slate-200'
                                    }`}
                                  >
                                    <Sparkles className="w-2.5 h-2.5" />
                                    <span>{pSecs.length} sections</span>
                                  </button>
                                </div>
                              </td>
                              <td className="px-4 py-3 text-right font-mono font-semibold text-slate-900 tabular-nums">
                                {formatNaira(p.price)}
                              </td>
                              <td className="px-4 py-3 text-right">
                                <div className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => startEditProduct(p)}
                                    className="px-2.5 py-1 rounded-md border border-slate-200 bg-white hover:bg-gold-500 hover:text-onyx-900 font-medium text-slate-700 transition"
                                  >
                                    Edit
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setPendingDelete({ kind: 'product', id: p.id, label: p.name })
                                    }
                                    aria-label={`Delete ${p.name}`}
                                    className="p-1.5 rounded-md text-red-600 hover:bg-red-50"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* -------------------- 3. CATEGORIES -------------------- */}
            {activeTab === 'categories' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-4 space-y-4 h-fit">
                  <form
                    onSubmit={handleAddCategory}
                    className="bg-white p-5 border border-slate-200 rounded-xl space-y-3.5 text-xs"
                  >
                    <h4 className="text-sm font-bold text-slate-900">Create Category</h4>
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Category Name *</label>
                      <input
                        type="text"
                        required
                        value={cName}
                        onChange={(e) => setCName(e.target.value)}
                        placeholder="e.g. Luxury Interiors"
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:border-[#1E3F39]"
                      />
                    </div>
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="block font-semibold text-slate-700">Cover Image</label>
                        <label className={`cursor-pointer text-[11px] font-semibold text-amber-700 hover:underline ${uploadingImage ? 'opacity-60 pointer-events-none' : ''}`}>
                          {uploadingImage ? 'Uploading...' : '+ Upload Photo'}
                          <input
                            type="file"
                            accept="image/*"
                            disabled={uploadingImage}
                            onChange={(e) => handleSingleAssetUpload(e, 'categories', setCImage)}
                            className="hidden"
                          />
                        </label>
                      </div>
                      <input
                        type="text"
                        value={cImage}
                        onChange={(e) => setCImage(e.target.value)}
                        placeholder="https://... or click + Upload Photo"
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:border-[#1E3F39]"
                      />
                    </div>
                    <button
                      type="submit"
                      className="w-full bg-[#0F172A] hover:bg-gold-500 hover:text-onyx-900 text-white font-semibold py-2.5 rounded-lg transition"
                    >
                      Add Category
                    </button>
                  </form>

                  <div className="bg-white p-5 border border-slate-200 rounded-xl space-y-3 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <h4 className="text-sm font-bold text-slate-900">Luxury Interior Categories</h4>
                      <Sparkles className="w-4 h-4 text-amber-600 shrink-0" />
                    </div>
                    <p className="text-[11px] text-slate-500 leading-relaxed">
                      One-click add curated luxury interior categories to your admin panel, product selector, and storefront.
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {LUXURY_INTERIOR_CATEGORIES.map((preset) => {
                        const exists = store.categories.some((c) => c.id === preset.id);
                        return (
                          <button
                            key={preset.id}
                            type="button"
                            disabled={exists}
                            onClick={() => handleAddLuxuryPreset(preset)}
                            className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium border transition ${
                              exists
                                ? 'bg-emerald-50 border-emerald-200 text-emerald-700 cursor-default'
                                : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-gold-500 hover:text-onyx-900 hover:border-gold-500'
                            }`}
                          >
                            {exists ? `✓ ${preset.name}` : `+ ${preset.name}`}
                          </button>
                        );
                      })}
                    </div>
                    {LUXURY_INTERIOR_CATEGORIES.some(
                      (preset) => !store.categories.some((c) => c.id === preset.id)
                    ) && (
                      <button
                        type="button"
                        onClick={handleAddAllLuxuryPresets}
                        className="w-full bg-amber-600 hover:bg-amber-700 text-white font-semibold py-2 rounded-lg transition"
                      >
                        Add All Missing Luxury Categories
                      </button>
                    )}
                  </div>
                </div>

                <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl overflow-hidden">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
                      <tr>
                        <th className="px-4 py-3 font-semibold">Category</th>
                        <th className="px-4 py-3 font-semibold">Slug ID</th>
                        <th className="px-4 py-3 font-semibold text-right">Items</th>
                        <th className="px-4 py-3 font-semibold text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {store.categories.map((c) => {
                        const count = store.products.filter((p) => p.category === c.id).length;
                        return (
                          <tr key={c.id} className="hover:bg-slate-50/70">
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-3">
                                <img
                                  src={c.image}
                                  alt={c.name}
                                  referrerPolicy="no-referrer"
                                  onError={handleImgFallback}
                                  className="w-9 h-9 rounded-lg object-cover bg-slate-100"
                                />
                                <span className="font-semibold text-slate-900">{c.name}</span>
                              </div>
                            </td>
                            <td className="px-4 py-3 font-mono text-slate-500">{c.id}</td>
                            <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-700">{count}</td>
                            <td className="px-4 py-3 text-right">
                              <button
                                type="button"
                                onClick={() =>
                                  setPendingDelete({ kind: 'category', id: c.id, label: c.name })
                                }
                                className="px-2.5 py-1 rounded-md text-red-600 hover:bg-red-50 font-medium"
                              >
                                Remove
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* -------------------- 4. ORDERS, PAYMENT CONFIRMATION & PER-PRODUCT TRACKING -------------------- */}
            {activeTab === 'orders' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-1.5 p-1 bg-white border border-slate-200 rounded-lg w-fit">
                  {['All', 'Pending', 'In Production', 'Out for Delivery', 'Delivered', 'Cancelled'].map((status) => (
                    <button
                      key={status}
                      type="button"
                      onClick={() => setOrderStatusFilter(status)}
                      className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition ${
                        orderStatusFilter === status
                          ? 'bg-[#0F172A] text-white'
                          : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                      }`}
                    >
                      {status}
                    </button>
                  ))}
                </div>

                {!filteredOrders.length ? (
                  <div className="bg-white p-10 border border-slate-200 rounded-xl text-center space-y-1">
                    <p className="text-sm font-semibold text-slate-800">No matching orders found</p>
                    <p className="text-xs text-slate-500">
                      Customer orders &amp; payment confirmations appear here.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {filteredOrders.map((o) => (
                      <div
                        key={o.id}
                        className="bg-white border border-slate-200 rounded-xl p-5 space-y-4 text-xs"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-3">
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono font-bold text-sm text-slate-900">{o.id}</span>
                              <span
                                className={`px-2 py-0.5 rounded border text-[11px] font-semibold ${statusBadgeClass(
                                  o.paymentStatus || 'Awaiting Confirmation'
                                )}`}
                              >
                                Payment: {o.paymentStatus || 'Awaiting Confirmation'}
                              </span>
                              <span className="text-slate-400 tabular-nums">
                                {new Date(o.createdAt).toLocaleString()}
                              </span>
                            </div>
                            <div className="text-slate-700">
                              <span className="font-semibold text-slate-900">{o.customerName}</span> &middot;{' '}
                              {o.phone} &middot; {o.address}, {o.city}
                            </div>
                            <div className="text-slate-500">
                              Method: <span className="font-medium text-slate-700">{o.paymentMethod}</span>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <div className="text-right mr-2">
                              <div className="text-[11px] text-slate-400">Total Paid</div>
                              <div className="font-mono font-bold text-sm text-slate-900 tabular-nums">
                                {formatNaira(o.total)}
                              </div>
                            </div>

                            {o.paymentStatus !== 'Confirmed' && (
                              <button
                                type="button"
                                onClick={() => handleConfirmOrderPayment(o.id)}
                                className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-gold-500 hover:text-onyx-900 text-white font-semibold px-3 py-1.5 rounded-lg transition"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>Confirm Payment</span>
                              </button>
                            )}

                            <select
                              value={o.status}
                              onChange={(e) => handleOrderStatusChange(o.id, e.target.value as OrderStatus)}
                              className="px-2.5 py-1.5 border border-slate-200 rounded-lg font-semibold bg-slate-50 text-xs"
                            >
                              <option value="Pending">Pending</option>
                              <option value="In Production">In Production</option>
                              <option value="Out for Delivery">Out for Delivery</option>
                              <option value="Delivered">Delivered</option>
                              <option value="Cancelled">Cancelled</option>
                            </select>

                            <button
                              type="button"
                              onClick={() =>
                                setPendingDelete({ kind: 'order', id: o.id, label: o.id })
                              }
                              aria-label={`Delete order ${o.id}`}
                              className="p-1.5 rounded-lg text-red-600 hover:bg-red-50 border border-red-200 transition"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        {/* Individual Product Tracking Codes & Live States */}
                        <div className="space-y-2">
                          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                            Individual Product Tracking Updates
                          </div>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                            {o.items.map((item, idx) => (
                              <div
                                key={idx}
                                className="bg-slate-50 border border-slate-200 rounded-lg p-3 flex flex-wrap items-center justify-between gap-2"
                              >
                                <div className="min-w-0">
                                  <div className="font-bold text-slate-900 truncate">
                                    {item.name} &times; {item.qty}
                                  </div>
                                  <div className="font-mono text-[11px] text-slate-500 mt-0.5">
                                    Code: <span className="font-semibold text-slate-800">{item.trackingCode || 'Not assigned'}</span>
                                  </div>
                                </div>
                                <select
                                  value={item.itemState || 'Payment Submitted'}
                                  onChange={(e) =>
                                    handleProductItemStateChange(
                                      o.id,
                                      idx,
                                      e.target.value as ProductTrackState
                                    )
                                  }
                                  className="px-2.5 py-1.5 border border-slate-300 rounded-md bg-white font-semibold text-slate-800 text-[11px]"
                                >
                                  {PRODUCT_STATES.map((st) => (
                                    <option key={st} value={st}>
                                      {st}
                                    </option>
                                  ))}
                                </select>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* -------------------- 5. CLIENT ACCOUNTS & PASSWORD RECOVERY -------------------- */}
            {activeTab === 'accounts' && (
              <div className="space-y-6 text-xs">
                <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                  <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-bold text-slate-900">
                        Registered Customer Accounts ({filteredAccounts.length})
                      </h3>
                      <p className="text-[11px] text-slate-500">
                        Accounts lock automatically for 5 minutes after 5 failed password trials.
                      </p>
                    </div>
                    <div className="inline-flex items-center gap-2 bg-amber-50 border border-amber-200 px-3 py-1.5 rounded-lg">
                      <KeyRound className="w-3.5 h-3.5 text-amber-700" />
                      <span>
                        Active Recovery PIN:{' '}
                        <strong className="font-mono text-slate-900">
                          {store.siteConfig.recoveryPin || DEFAULT_RECOVERY_PIN}
                        </strong>
                      </span>
                    </div>
                  </div>

                  {!filteredAccounts.length ? (
                    <div className="p-10 text-center space-y-1">
                      <p className="text-sm font-semibold text-slate-800">No customer accounts registered yet</p>
                      <p className="text-xs text-slate-500">
                        Customers who create an account via the Sign In icon appear here.
                      </p>
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left">
                        <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
                          <tr>
                            <th className="px-4 py-3 font-semibold">Client</th>
                            <th className="px-4 py-3 font-semibold">Contact</th>
                            <th className="px-4 py-3 font-semibold">Security Status</th>
                            <th className="px-4 py-3 font-semibold text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {filteredAccounts.map((acc) => {
                            const isLocked = Boolean(acc.lockedUntil && Date.now() < acc.lockedUntil);
                            return (
                              <tr key={acc.id} className="hover:bg-slate-50/70">
                                <td className="px-4 py-3">
                                  <div className="font-bold text-slate-900">{acc.name}</div>
                                  <div className="font-mono text-[11px] text-slate-400">{acc.id}</div>
                                </td>
                                <td className="px-4 py-3 text-slate-600">
                                  <div>{acc.email}</div>
                                  <div className="text-[11px] text-slate-400">{acc.phone}</div>
                                </td>
                                <td className="px-4 py-3">
                                  {isLocked ? (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded border bg-red-50 text-red-700 border-red-200 font-semibold">
                                      Locked ({acc.failedAttempts} fails)
                                    </span>
                                  ) : (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded border bg-emerald-50 text-emerald-700 border-emerald-200 font-semibold">
                                      Active &middot; {acc.failedAttempts || 0}/5 fails
                                    </span>
                                  )}
                                </td>
                                <td className="px-4 py-3 text-right">
                                  <div className="inline-flex items-center gap-1.5">
                                    {isLocked && (
                                      <button
                                        type="button"
                                        onClick={() => handleUnlockAccount(acc.id)}
                                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 bg-white hover:bg-gold-500 hover:text-onyx-900 font-medium text-slate-700 transition"
                                      >
                                        <Unlock className="w-3 h-3" />
                                        <span>Unlock</span>
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      onClick={() => handleResendRecoveryPin(acc.id)}
                                      className="px-2.5 py-1 rounded-md border border-slate-200 bg-white hover:bg-gold-500 hover:text-onyx-900 font-medium text-slate-700 transition"
                                    >
                                      Send PIN
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setPendingDelete({
                                          kind: 'account',
                                          id: acc.id,
                                          label: `${acc.name} (${acc.email})`,
                                        })
                                      }
                                      aria-label={`Delete ${acc.email}`}
                                      className="p-1.5 rounded-md text-red-600 hover:bg-red-50"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                {/* Automatic Password Recovery Dispatch Log */}
                <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                  <div className="px-5 py-4 border-b border-slate-200">
                    <h3 className="text-sm font-bold text-slate-900">
                      Automatic Admin-to-Front Recovery Dispatches ({store.recoveryMessages.length})
                    </h3>
                  </div>
                  {!store.recoveryMessages.length ? (
                    <div className="p-6 text-center text-slate-500">
                      No forgotten-password PIN dispatches logged yet.
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-100">
                      {store.recoveryMessages.map((m) => (
                        <div key={m.id} className="px-5 py-3 flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <div className="font-semibold text-slate-900">
                              {m.customerName} ({m.email})
                            </div>
                            <div className="text-[11px] text-slate-500">{m.message}</div>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-bold bg-slate-100 px-2 py-0.5 rounded">
                              PIN: {m.pin}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded text-[11px] font-semibold ${
                                m.used ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'
                              }`}
                            >
                              {m.used ? 'Used' : 'Dispatched'}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* -------------------- 6. PAYMENT SETUP (NORMAL BANK ACCOUNTS & PAYMENT GATEWAYS) -------------------- */}
            {activeTab === 'payments' && (
              <div className="space-y-6 text-xs">
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {/* Normal Bank Accounts */}
                  <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
                    <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
                      <Landmark className="w-4 h-4 text-[#1E3F39]" />
                      <div>
                        <h3 className="text-sm font-bold text-slate-900">Normal Bank Accounts</h3>
                        <p className="text-[11px] text-slate-500">
                          Displayed to customers at checkout for direct transfer before pressing &ldquo;I Have Made Payment&rdquo;.
                        </p>
                      </div>
                    </div>

                    <form onSubmit={handleAddBankAccount} className="space-y-3 bg-slate-50 p-4 rounded-xl border border-slate-200">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <input
                          type="text"
                          required
                          value={bankName}
                          onChange={(e) => setBankName(e.target.value)}
                          placeholder="Bank Name (e.g. GTBank)"
                          className="px-3 py-2 bg-white border border-slate-300 rounded-lg"
                        />
                        <input
                          type="text"
                          required
                          value={accountNumber}
                          onChange={(e) => setAccountNumber(e.target.value)}
                          placeholder="Account Number"
                          className="px-3 py-2 bg-white border border-slate-300 rounded-lg font-mono"
                        />
                      </div>
                      <input
                        type="text"
                        required
                        value={accountName}
                        onChange={(e) => setAccountName(e.target.value)}
                        placeholder="Account Name (e.g. NORVIK FURNITURE)"
                        className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg"
                      />
                      <input
                        type="text"
                        value={bankInstructions}
                        onChange={(e) => setBankInstructions(e.target.value)}
                        placeholder="Payment note / instructions (optional)"
                        className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg"
                      />
                      <button
                        type="submit"
                        className="w-full bg-[#0F172A] hover:bg-gold-500 hover:text-onyx-900 text-white font-semibold py-2.5 rounded-lg transition"
                      >
                        Add Bank Account
                      </button>
                    </form>

                    <div className="space-y-2.5">
                      {(store.siteConfig.bankAccounts || []).map((b) => (
                        <div
                          key={b.id}
                          className="border border-slate-200 rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-2"
                        >
                          <div>
                            <div className="font-bold text-slate-900">{b.bankName}</div>
                            <div className="text-slate-600">{b.accountName}</div>
                            <div className="font-mono font-bold text-slate-900">{b.accountNumber}</div>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleToggleBankActive(b.id)}
                              className={`px-2.5 py-1 rounded border text-[11px] font-semibold ${
                                b.active
                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                  : 'bg-slate-100 text-slate-500 border-slate-200'
                              }`}
                            >
                              {b.active ? 'Active' : 'Hidden'}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setPendingDelete({
                                  kind: 'bank',
                                  id: b.id,
                                  label: `${b.bankName} (${b.accountNumber})`,
                                })
                              }
                              className="p-1.5 text-red-600 hover:bg-red-50 rounded-md"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Payment Gateways */}
                  <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
                    <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
                      <CreditCard className="w-4 h-4 text-[#1E3F39]" />
                      <div>
                        <h3 className="text-sm font-bold text-slate-900">Online Payment Gateways</h3>
                        <p className="text-[11px] text-slate-500">
                          Add Paystack, Flutterwave, Monnify, or Stripe checkout links for instant online payments.
                        </p>
                      </div>
                    </div>

                    <form onSubmit={handleAddGateway} className="space-y-3 bg-slate-50 p-4 rounded-xl border border-slate-200">
                      <input
                        type="text"
                        required
                        value={gwName}
                        onChange={(e) => setGwName(e.target.value)}
                        placeholder="Gateway Name (e.g. Paystack Card Checkout)"
                        className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg"
                      />
                      <input
                        type="url"
                        required
                        value={gwLink}
                        onChange={(e) => setGwLink(e.target.value)}
                        placeholder="https://paystack.com/pay/..."
                        className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg"
                      />
                      <input
                        type="text"
                        value={gwInstructions}
                        onChange={(e) => setGwInstructions(e.target.value)}
                        placeholder="Gateway instructions (optional)"
                        className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg"
                      />
                      <button
                        type="submit"
                        className="w-full bg-[#0F172A] hover:bg-gold-500 hover:text-onyx-900 text-white font-semibold py-2.5 rounded-lg transition"
                      >
                        Add Payment Gateway
                      </button>
                    </form>

                    <div className="space-y-2.5">
                      {(store.siteConfig.paymentGateways || []).map((g) => (
                        <div
                          key={g.id}
                          className="border border-slate-200 rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className="font-bold text-slate-900">{g.name}</div>
                            <div className="text-[11px] text-slate-500 truncate max-w-[240px]">
                              {g.paymentLink}
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleToggleGatewayActive(g.id)}
                              className={`px-2.5 py-1 rounded border text-[11px] font-semibold ${
                                g.active
                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                  : 'bg-slate-100 text-slate-500 border-slate-200'
                              }`}
                            >
                              {g.active ? 'Active' : 'Hidden'}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setPendingDelete({ kind: 'gateway', id: g.id, label: g.name })
                              }
                              className="p-1.5 text-red-600 hover:bg-red-50 rounded-md"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Recovery PIN Configuration */}
                    <form
                      onSubmit={handleSaveRecoveryPin}
                      className="border-t border-slate-200 pt-4 space-y-2"
                    >
                      <label className="block font-bold text-slate-900">
                        Forgotten Password Admin PIN (Auto-Sent to Front)
                      </label>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={recoveryPinInput}
                          onChange={(e) => setRecoveryPinInput(e.target.value)}
                          className="flex-1 px-3 py-2 border border-slate-300 rounded-lg font-mono font-bold"
                        />
                        <button
                          type="submit"
                          className="bg-[#0F172A] hover:bg-gold-500 hover:text-onyx-900 text-white px-4 py-2 rounded-lg font-semibold transition"
                        >
                          Save PIN
                        </button>
                      </div>
                    </form>
                  </div>
                </div>
              </div>
            )}

            {/* -------------------- 7. CUSTOM REQUESTS -------------------- */}
            {activeTab === 'requests' && (
              <div className="space-y-3">
                {!store.customRequests.length ? (
                  <div className="bg-white p-10 border border-slate-200 rounded-xl text-center space-y-1">
                    <p className="text-sm font-semibold text-slate-800">No custom design requests yet</p>
                    <p className="text-xs text-slate-500">
                      Bespoke furniture requests submitted on the Custom Order page appear here.
                    </p>
                  </div>
                ) : (
                  store.customRequests.map((r) => (
                    <div
                      key={r.id}
                      className="bg-white p-5 border border-slate-200 rounded-xl flex flex-col sm:flex-row sm:items-start justify-between gap-4 text-xs"
                    >
                      <div className="space-y-1.5 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono font-bold text-slate-900">{r.id}</span>
                          <span className="text-slate-300">&middot;</span>
                          <span className="font-bold text-sm text-slate-900">{r.furnitureType}</span>
                          <span className="text-slate-300">&middot;</span>
                          <span className="text-slate-500 tabular-nums">
                            {new Date(r.createdAt).toLocaleDateString()}
                          </span>
                        </div>
                        <div className="text-slate-600">
                          Client: <span className="font-semibold text-slate-900">{r.name}</span> ({r.phone}) &middot; Budget:{' '}
                          <span className="font-semibold text-slate-900">{r.budget}</span> &middot; Dimensions:{' '}
                          {r.dimensions || 'Not specified'}
                        </div>
                        <p className="text-slate-800 bg-slate-50 border border-slate-200 rounded-lg p-3 leading-relaxed">
                          {r.notes}
                        </p>
                        {r.referenceImage && (
                          <img
                            src={r.referenceImage}
                            alt="Client reference"
                            className="h-24 rounded-lg object-cover border border-slate-200 mt-2"
                          />
                        )}
                      </div>
                      <div className="shrink-0">
                        <select
                          value={r.status}
                          onChange={(e) =>
                            handleRequestStatusChange(
                              r.id,
                              e.target.value as 'New' | 'Quoted' | 'In Progress' | 'Completed'
                            )
                          }
                          className="px-3 py-1.5 border border-slate-200 rounded-lg font-semibold bg-slate-50 text-xs"
                        >
                          <option value="New">New</option>
                          <option value="Quoted">Quoted</option>
                          <option value="In Progress">In Progress</option>
                          <option value="Completed">Completed</option>
                        </select>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

            {/* -------------------- 8. PROJECTS MANAGER -------------------- */}
            {activeTab === 'projects' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <form
                  onSubmit={handleAddProject}
                  className="lg:col-span-4 bg-white p-5 border border-slate-200 rounded-xl space-y-3 text-xs h-fit"
                >
                  <h4 className="text-sm font-bold text-slate-900">Add Portfolio Project</h4>
                  <input
                    type="text"
                    required
                    value={projTitle}
                    onChange={(e) => setProjTitle(e.target.value)}
                    placeholder="Project Title *"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  />
                  <input
                    type="text"
                    value={projLocation}
                    onChange={(e) => setProjLocation(e.target.value)}
                    placeholder="Location (e.g. Ikoyi, Lagos)"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  />
                  <input
                    type="text"
                    value={projCategory}
                    onChange={(e) => setProjCategory(e.target.value)}
                    placeholder="Category"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  />
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-slate-700">Project Photo</span>
                      <label className={`cursor-pointer text-[11px] font-semibold text-amber-700 hover:underline ${uploadingImage ? 'opacity-60 pointer-events-none' : ''}`}>
                        {uploadingImage ? 'Uploading...' : '+ Upload Photo'}
                        <input
                          type="file"
                          accept="image/*"
                          disabled={uploadingImage}
                          onChange={(e) => handleSingleAssetUpload(e, 'projects', setProjImage)}
                          className="hidden"
                        />
                      </label>
                    </div>
                    <input
                      type="text"
                      value={projImage}
                      onChange={(e) => setProjImage(e.target.value)}
                      placeholder="Image URL or click + Upload Photo"
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                    />
                  </div>
                  <textarea
                    rows={3}
                    value={projSummary}
                    onChange={(e) => setProjSummary(e.target.value)}
                    placeholder="Project Summary"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  />
                  <button
                    type="submit"
                    className="w-full bg-[#0F172A] hover:bg-gold-500 hover:text-onyx-900 text-white font-semibold py-2.5 rounded-lg transition"
                  >
                    Publish Project
                  </button>
                </form>

                <div className="lg:col-span-8 space-y-3">
                  {store.projects.map((proj) => (
                    <div
                      key={proj.id}
                      className="bg-white p-4 border border-slate-200 rounded-xl flex items-center justify-between gap-4"
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <img
                          src={proj.image}
                          alt={proj.title}
                          referrerPolicy="no-referrer"
                          onError={handleImgFallback}
                          className="w-16 h-16 rounded-lg object-cover shrink-0 bg-slate-100"
                        />
                        <div className="min-w-0 space-y-0.5">
                          <div className="text-sm font-bold text-slate-900 truncate">{proj.title}</div>
                          <div className="text-xs text-slate-500">
                            {proj.location} &middot; {proj.category}
                          </div>
                          <p className="text-xs text-slate-600 line-clamp-1">{proj.summary}</p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setPendingDelete({ kind: 'project', id: proj.id, label: proj.title })
                        }
                        className="px-3 py-1.5 rounded-md text-red-600 hover:bg-red-50 text-xs font-semibold shrink-0"
                      >
                        Delete
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* -------------------- 9. SUBSCRIBERS -------------------- */}
            {activeTab === 'subscribers' && (
              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden text-xs">
                {!store.subscribers.length ? (
                  <div className="p-10 text-center space-y-1">
                    <p className="text-sm font-semibold text-slate-800">No newsletter subscribers yet</p>
                    <p className="text-xs text-slate-500">
                      Emails submitted through the footer newsletter box are collected here.
                    </p>
                  </div>
                ) : (
                  <table className="w-full text-left">
                    <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
                      <tr>
                        <th className="px-4 py-3 font-semibold">Email Address</th>
                        <th className="px-4 py-3 font-semibold text-right">Subscribed Date</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {store.subscribers.map((sub, i) => (
                        <tr key={i} className="hover:bg-slate-50/70">
                          <td className="px-4 py-3 font-semibold text-slate-900">{sub.email}</td>
                          <td className="px-4 py-3 text-right text-slate-500 font-mono tabular-nums">
                            {new Date(sub.subscribedAt).toLocaleString()}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            )}

            {/* -------------------- 10. SITE SETTINGS -------------------- */}
            {activeTab === 'settings' && (
              <form
                onSubmit={handleSaveSettings}
                className="bg-white p-6 border border-slate-200 rounded-xl space-y-5 text-xs max-w-4xl"
              >
                <div>
                  <h3 className="text-sm font-bold text-slate-900">Contact &amp; Showroom Details</h3>
                  <p className="text-slate-500 mt-0.5">
                    Changes update WhatsApp order routing, contact page, and footer immediately.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Display Phone</label>
                    <input
                      type="text"
                      value={cfgPhone}
                      onChange={(e) => setCfgPhone(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">WhatsApp Number (digits)</label>
                    <input
                      type="text"
                      value={cfgWhatsapp}
                      onChange={(e) => setCfgWhatsapp(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Operating Hours</label>
                    <input
                      type="text"
                      value={cfgHours}
                      onChange={(e) => setCfgHours(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Support Email</label>
                    <input
                      type="email"
                      value={cfgEmail}
                      onChange={(e) => setCfgEmail(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Top Slogan</label>
                    <input
                      type="text"
                      value={cfgSlogan}
                      onChange={(e) => setCfgSlogan(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Footer Slogan</label>
                    <input
                      type="text"
                      value={cfgFooterSlogan}
                      onChange={(e) => setCfgFooterSlogan(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Showroom Address</label>
                  <input
                    type="text"
                    value={cfgAddress}
                    onChange={(e) => setCfgAddress(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Craftsmanship Heading</label>
                    <input
                      type="text"
                      value={cfgCraftTitle}
                      onChange={(e) => setCfgCraftTitle(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Craftsmanship Description</label>
                    <input
                      type="text"
                      value={cfgCraftDesc}
                      onChange={(e) => setCfgCraftDesc(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-200">
                  {confirmReset ? (
                    <div className="flex items-center gap-2">
                      <span className="text-red-700 font-semibold">Reset entire catalog?</span>
                      <button
                        type="button"
                        onClick={handleResetDefaults}
                        className="px-3 py-1.5 bg-red-600 hover:bg-red-700 text-white rounded-md font-semibold"
                      >
                        Yes, Reset
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmReset(false)}
                        className="px-3 py-1.5 border border-slate-300 rounded-md text-slate-700"
                      >
                        No, Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmReset(true)}
                      className="text-red-600 font-semibold hover:underline"
                    >
                      Reset to Default Data
                    </button>
                  )}

                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 bg-[#0F172A] hover:bg-gold-500 hover:text-onyx-900 text-white font-semibold px-6 py-2.5 rounded-lg transition"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Save Configuration</span>
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>

      {/* ==================== YES / NO DELETE CONFIRMATION DIALOG ==================== */}
      {pendingDelete && (
        <div
          onClick={(e) => e.target === e.currentTarget && setPendingDelete(null)}
          className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
        >
          <div className="modal-fade w-full max-w-sm bg-white rounded-2xl border border-slate-200 shadow-2xl p-6 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-red-100 text-red-600 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-slate-900">Confirm Deletion</h4>
                <p className="text-xs text-slate-500 capitalize">Delete {pendingDelete.kind}</p>
              </div>
            </div>
            <p className="text-xs text-slate-700 leading-relaxed">
              Are you sure you want to delete <strong className="text-slate-900">&ldquo;{pendingDelete.label}&rdquo;</strong>? This action cannot be undone.
            </p>
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setPendingDelete(null)}
                className="px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-gold-500 hover:text-onyx-900 hover:border-gold-500 text-xs font-semibold text-slate-700 transition"
              >
                No, Cancel
              </button>
              <button
                type="button"
                onClick={executeConfirmedDelete}
                className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-xs font-semibold text-white transition"
              >
                Yes, Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
