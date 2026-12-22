import { CartItem, Category, StoreData } from '../types';

export const STORAGE_KEY = 'norvik_furniture_store_v1';
export const CART_STORAGE_KEY = 'norvik_cart_v1';
export const DEFAULT_RECOVERY_PIN = 'Noo1001';
export const HERO_DEFAULT_IMAGE = '/src/assets/images/hero_modern_living_room_1795849439760.jpg';

const memoryStorage: Record<string, string> = {};

export function safeGetStorage(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return Object.prototype.hasOwnProperty.call(memoryStorage, key) ? memoryStorage[key] : null;
  }
}

export function safeSetStorage(key: string, value: string): boolean {
  memoryStorage[key] = value;
  try {
    window.localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

export function deepClone<T>(obj: T): T {
  return JSON.parse(JSON.stringify(obj));
}

export const FALLBACK_IMG =
  'data:image/svg+xml;charset=UTF-8,' +
  encodeURIComponent(`
      <svg xmlns="http://www.w3.org/2000/svg" width="800" height="600" viewBox="0 0 800 600">
        <rect width="800" height="600" fill="#2C1B11"/>
        <text x="50%" y="48%" dominant-baseline="middle" text-anchor="middle" fill="#E5BA73" font-family="Georgia, serif" font-size="34" font-weight="bold">NORVIK</text>
        <text x="50%" y="56%" dominant-baseline="middle" text-anchor="middle" fill="#FAF6F0" font-family="Georgia, serif" font-style="italic" font-size="18">Furniture &amp; Interiors</text>
      </svg>
    `);

export const DEFAULT_DATA: StoreData = {
  siteConfig: {
    brandName: 'NORVIK',
    subBrand: 'Furniture & Interiors',
    phone: '+234 706 719 4177',
    whatsapp: '2347067194177',
    hours: 'Mon – Sat: 8am – 7pm',
    slogan: 'Crafting Comfort. Inspiring Living.',
    footerSlogan: 'Your Dream Home. Our Craftsmanship.',
    address: 'Plot 14, Lekki-Epe Expressway, Victoria Island / Lekki Phase 1, Lagos, Nigeria',
    email: 'hello@norvikinteriors.com',
    recoveryPin: DEFAULT_RECOVERY_PIN,
    bankAccounts: [
      {
        id: 'bank-1',
        bankName: 'Moniepoint MFB',
        accountName: 'NORVIK FURNITURE AND INTERIORS',
        accountNumber: '8045219301',
        instructions: 'Use your full name as transfer narration, then click "I Have Made Payment".',
        active: true,
      },
    ],
    paymentGateways: [
      {
        id: 'gw-1',
        name: 'Paystack Online Checkout',
        paymentLink: 'https://paystack.com',
        instructions: 'Pay securely by debit card, USSD, or instant bank transfer via gateway.',
        active: true,
      },
    ],
    heroSlides: [
      {
        title: 'Modern Furniture for Modern Living',
        subtitle: 'Beautifully crafted sofas, beds, kitchen cabinets and more – designed for your comfort.',
        image: HERO_DEFAULT_IMAGE,
      },
      {
        title: 'Bespoke Interiors Tailored for Elegance',
        subtitle: 'Hand-built Nigerian hardwood frames, Italian upholstery fabrics, and timeless architectural finishes.',
        image: 'https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=1600&q=80',
      },
      {
        title: 'Luxury Kitchens & Master Bedrooms',
        subtitle: 'Precision cabinetry, soft-close hardware, and custom wardrobes crafted to fit your exact space.',
        image: 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1600&q=80',
      },
    ],
    craftsmanshipTitle: 'Our Craftsmanship',
    craftsmanshipDesc: 'From our workshop to your home, experience the fine quality of our handwork.',
    craftsmanshipImages: [
      {
        title: 'Precision Hardwood Joinery',
        image: 'https://images.unsplash.com/photo-1504148455328-c376907d081c?auto=format&fit=crop&w=800&q=80',
      },
      {
        title: 'Master Upholstery Finishing',
        image: 'https://images.unsplash.com/photo-1581783898377-1c85bf937427?auto=format&fit=crop&w=800&q=80',
      },
      {
        title: 'Bespoke Kitchen Installation',
        image: 'https://images.unsplash.com/photo-1556911220-bff31c812dba?auto=format&fit=crop&w=800&q=80',
      },
      {
        title: 'Turnkey Living Room Styling',
        image: 'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=800&q=80',
      },
    ],
  },
  categories: [
    {
      id: 'sofas',
      name: 'Sofas & Chairs',
      image: 'https://images.unsplash.com/photo-1555041469-a586c61ea9bc?auto=format&fit=crop&w=700&q=80',
    },
    {
      id: 'beds',
      name: 'Beds & Bed Frames',
      image: 'https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?auto=format&fit=crop&w=700&q=80',
    },
    {
      id: 'kitchen',
      name: 'Kitchen Cabinets',
      image: 'https://images.unsplash.com/photo-1556911220-bff31c812dba?auto=format&fit=crop&w=700&q=80',
    },
    {
      id: 'dining',
      name: 'Dining Furniture',
      image: 'https://images.unsplash.com/photo-1617806118233-18e1de247200?auto=format&fit=crop&w=700&q=80',
    },
    {
      id: 'wardrobes',
      name: 'Wardrobes',
      image: 'https://images.unsplash.com/photo-1595428774223-ef52624120d2?auto=format&fit=crop&w=700&q=80',
    },
    {
      id: 'office',
      name: 'Office Furniture',
      image: 'https://images.unsplash.com/photo-1524758631624-e2822e304c36?auto=format&fit=crop&w=700&q=80',
    },
    {
      id: 'luxury-interiors',
      name: 'Luxury Interiors',
      image: 'https://images.unsplash.com/photo-1618221195710-dd6b41faaea6?auto=format&fit=crop&w=700&q=80',
    },
    {
      id: 'living-room',
      name: 'Living Room Sets',
      image: 'https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=700&q=80',
    },
    {
      id: 'accent-chairs',
      name: 'Accent Chairs',
      image: 'https://images.unsplash.com/photo-1586023492125-27b2c045efd7?auto=format&fit=crop&w=700&q=80',
    },
    {
      id: 'tv-consoles',
      name: 'TV Units & Consoles',
      image: 'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=700&q=80',
    },
    {
      id: 'lighting-decor',
      name: 'Lighting & Decor',
      image: 'https://images.unsplash.com/photo-1581783898377-1c85bf937427?auto=format&fit=crop&w=700&q=80',
    },
    {
      id: 'outdoor-lounge',
      name: 'Outdoor Lounge',
      image: 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=700&q=80',
    },
  ],
  products: [
    {
      id: 'p1',
      name: 'Luxury 3-Seater Sofa',
      category: 'sofas',
      price: 450000,
      featured: true,
      sections: ['hero', 'new-arrivals', 'all-products'],
      dimensions: '230cm (W) × 95cm (D) × 82cm (H)',
      material: 'Kiln-dried hardwood frame, high-density foam, stain-resistant linen fabric',
      description:
        'Handcrafted Norvik signature 3-seater sofa featuring deep plush cushions, solid wood legs, and timeless channel-tufted elegance.',
      image: 'https://images.unsplash.com/photo-1540574163026-643ea20ade25?auto=format&fit=crop&w=800&q=80',
    },
    {
      id: 'p2',
      name: 'Modern Bed Frame',
      category: 'beds',
      price: 380000,
      featured: true,
      sections: ['new-arrivals', 'all-products'],
      dimensions: 'King Size (6ft × 6ft) / Queen Available',
      material: 'Solid Mahogany base, soft-touch velvet upholstery, orthopedic slats',
      description:
        'Low-profile architectural bed frame with a padded headboard designed for luxurious hotel-grade rest in your master suite.',
      image: 'https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?auto=format&fit=crop&w=800&q=80',
    },
    {
      id: 'p3',
      name: 'Fitted Kitchen Cabinet',
      category: 'kitchen',
      price: 650000,
      featured: true,
      sections: ['new-arrivals', 'all-products'],
      dimensions: 'Custom L-Shape / U-Shape / Island',
      material: 'Moisture-resistant HDF, Blum soft-close hinges, quartz countertop ready',
      description:
        'Complete modular fitted kitchen cabinetry with sleek matte woodgrain doors, under-cabinet LED channels, and deep pantry pull-outs.',
      image: 'https://images.unsplash.com/photo-1556911220-bff31c812dba?auto=format&fit=crop&w=800&q=80',
    },
    {
      id: 'p4',
      name: 'Elegant Dining Set',
      category: 'dining',
      price: 520000,
      featured: true,
      sections: ['new-arrivals', 'all-products'],
      dimensions: '6-Seater Table (180cm × 95cm) + 6 Chairs',
      material: 'Natural Teak veneer top, solid hardwood legs, suede-upholstered chairs',
      description:
        'Warm modern dining ensemble built for memorable family gatherings and dinner hosting, complete with six ergonomic padded dining chairs.',
      image: 'https://images.unsplash.com/photo-1617806118233-18e1de247200?auto=format&fit=crop&w=800&q=80',
    },
    {
      id: 'p5',
      name: 'Royal L-Shape Sectional',
      category: 'sofas',
      price: 780000,
      featured: false,
      sections: ['all-products', 'curated-combos'],
      dimensions: '310cm × 190cm Chaise',
      material: 'Seasoned Iroko frame, Turkish velvet upholstery, feather-blend cushions',
      description:
        'Spacious corner sectional sofa designed for contemporary open-plan living rooms, available in custom left or right chaise orientation.',
      image: 'https://images.unsplash.com/photo-1555041469-a586c61ea9bc?auto=format&fit=crop&w=800&q=80',
    },
    {
      id: 'p6',
      name: 'Glass-Door Master Wardrobe',
      category: 'wardrobes',
      price: 590000,
      featured: false,
      sections: ['all-products'],
      dimensions: '240cm (W) × 220cm (H) × 60cm (D)',
      material: 'Walnut laminate, tinted tempered glass doors, motion sensor LEDs',
      description:
        'Floor-to-ceiling boutique wardrobe featuring soft-close drawers, velvet jewelry organizer, and illuminated hanging bays.',
      image: 'https://images.unsplash.com/photo-1595428774223-ef52624120d2?auto=format&fit=crop&w=800&q=80',
    },
    {
      id: 'p7',
      name: 'Executive Office Desk Set',
      category: 'office',
      price: 340000,
      featured: false,
      sections: ['all-products'],
      dimensions: '160cm × 80cm Desk + Ergonomic Chair',
      material: 'Scratch-resistant oak finish, powder-coated steel frame, cable grommets',
      description:
        'Sleek executive workstation with side return storage and breathable mesh ergonomic chair for productive home or corporate offices.',
      image: 'https://images.unsplash.com/photo-1524758631624-e2822e304c36?auto=format&fit=crop&w=800&q=80',
    },
    {
      id: 'p8',
      name: 'Velvet Accent Lounge Chair',
      category: 'sofas',
      price: 195000,
      featured: false,
      sections: ['all-products', 'curated-combos'],
      dimensions: '78cm (W) × 80cm (D) × 76cm (H)',
      material: 'Brushed brass legs, plush boucle/velvet upholstery',
      description:
        'Sculpted reading and lounge armchair that adds instant warmth and sophistication to bedrooms, lounges, or reception spaces.',
      image: 'https://images.unsplash.com/photo-1586023492125-27b2c045efd7?auto=format&fit=crop&w=800&q=80',
    },
  ],
  projects: [
    {
      id: 'proj1',
      title: 'Ikoyi Penthouse Full Furnishing',
      location: 'Ikoyi, Lagos',
      category: 'Residential Interior',
      image: 'https://images.unsplash.com/photo-1618221195710-dd6b41faaea6?auto=format&fit=crop&w=900&q=80',
      summary: 'Custom L-shaped living room sofa, fluted walnut TV media wall, and 8-seater marble dining room installation.',
    },
    {
      id: 'proj2',
      title: 'Lekki Phase 1 Contemporary Kitchen',
      location: 'Lekki, Lagos',
      category: 'Kitchen Cabinetry',
      image: 'https://images.unsplash.com/photo-1556911220-bff31c812dba?auto=format&fit=crop&w=900&q=80',
      summary: 'Bespoke matte espresso & warm oak kitchen island with integrated appliances and concealed pantry.',
    },
    {
      id: 'proj3',
      title: 'Maitama Luxury Villa Bedrooms',
      location: 'Abuja',
      category: 'Beds & Wardrobes',
      image: 'https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?auto=format&fit=crop&w=900&q=80',
      summary: 'Four bespoke upholstered king bed frames paired with walk-in glass-front wardrobes.',
    },
    {
      id: 'proj4',
      title: 'Victoria Island Executive Suite',
      location: 'Victoria Island, Lagos',
      category: 'Corporate Office',
      image: 'https://images.unsplash.com/photo-1524758631624-e2822e304c36?auto=format&fit=crop&w=900&q=80',
      summary: 'Boardroom tables, executive desks, acoustic wall paneling, and reception lounge seating.',
    },
  ],
  orders: [],
  customRequests: [],
  subscribers: [],
  accounts: [],
  recoveryMessages: [],
};

export const LUXURY_INTERIOR_CATEGORIES: Category[] = DEFAULT_DATA.categories.slice(6);

export function loadStore(): StoreData {
  try {
    const raw = safeGetStorage(STORAGE_KEY);
    if (!raw) return deepClone(DEFAULT_DATA);
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return deepClone(DEFAULT_DATA);

    const defaults = deepClone(DEFAULT_DATA);
    const parsedCfg = parsed.siteConfig && typeof parsed.siteConfig === 'object' ? parsed.siteConfig : {};

    const mergedHeroSlides =
      Array.isArray(parsedCfg.heroSlides) && parsedCfg.heroSlides.length
        ? parsedCfg.heroSlides.map((slide: { title: string; subtitle: string; image: string }, idx: number) =>
            idx === 0 && slide?.image?.includes('photo-1618221195710-dd6b41faaea6')
              ? { ...slide, image: HERO_DEFAULT_IMAGE }
              : slide
          )
        : defaults.siteConfig.heroSlides;

    return {
      ...defaults,
      ...parsed,
      categories: Array.isArray(parsed.categories) ? parsed.categories : defaults.categories,
      products: Array.isArray(parsed.products) ? parsed.products : defaults.products,
      projects: Array.isArray(parsed.projects) ? parsed.projects : defaults.projects,
      orders: Array.isArray(parsed.orders) ? parsed.orders : [],
      customRequests: Array.isArray(parsed.customRequests) ? parsed.customRequests : [],
      subscribers: Array.isArray(parsed.subscribers) ? parsed.subscribers : [],
      accounts: Array.isArray(parsed.accounts) ? parsed.accounts : [],
      recoveryMessages: Array.isArray(parsed.recoveryMessages) ? parsed.recoveryMessages : [],
      siteConfig: {
        ...defaults.siteConfig,
        ...parsedCfg,
        recoveryPin: parsedCfg.recoveryPin || DEFAULT_RECOVERY_PIN,
        bankAccounts: Array.isArray(parsedCfg.bankAccounts)
          ? parsedCfg.bankAccounts
          : defaults.siteConfig.bankAccounts,
        paymentGateways: Array.isArray(parsedCfg.paymentGateways)
          ? parsedCfg.paymentGateways
          : defaults.siteConfig.paymentGateways,
        craftsmanshipImages: Array.isArray(parsedCfg.craftsmanshipImages)
          ? parsedCfg.craftsmanshipImages
          : defaults.siteConfig.craftsmanshipImages,
        heroSlides: mergedHeroSlides,
      },
    };
  } catch {
    return deepClone(DEFAULT_DATA);
  }
}

export function loadCart(): CartItem[] {
  try {
    const raw = safeGetStorage(CART_STORAGE_KEY);
    const parsed = JSON.parse(raw || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function formatNaira(amount: number): string {
  return '₦' + Number(amount || 0).toLocaleString('en-NG');
}

export function compressImageFile(file: File, maxWidth = 900): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const scale = Math.min(1, maxWidth / img.width);
        canvas.width = img.width * scale;
        canvas.height = img.height * scale;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        }
        resolve(canvas.toDataURL('image/jpeg', 0.78));
      };
      img.onerror = reject;
      img.src = String(e.target?.result || '');
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}
