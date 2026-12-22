export interface HeroSlide {
  title: string;
  subtitle: string;
  image: string;
}

export interface CraftsmanshipImage {
  title: string;
  image: string;
}

export interface BankAccount {
  id: string;
  bankName: string;
  accountName: string;
  accountNumber: string;
  instructions?: string;
  active: boolean;
}

export interface PaymentGateway {
  id: string;
  name: string;
  paymentLink: string;
  instructions?: string;
  active: boolean;
}

export interface SiteConfig {
  brandName: string;
  subBrand: string;
  phone: string;
  whatsapp: string;
  hours: string;
  slogan: string;
  footerSlogan: string;
  address: string;
  email: string;
  recoveryPin: string;
  bankAccounts: BankAccount[];
  paymentGateways: PaymentGateway[];
  heroSlides: HeroSlide[];
  craftsmanshipTitle: string;
  craftsmanshipDesc: string;
  craftsmanshipImages: CraftsmanshipImage[];
}

export interface Category {
  id: string;
  name: string;
  image: string;
}

export type ProductSection = 'hero' | 'new-arrivals' | 'all-products' | 'curated-combos';

export interface Product {
  id: string;
  name: string;
  category: string;
  price: number;
  featured: boolean;
  sections?: ProductSection[];
  dimensions: string;
  material: string;
  description: string;
  image: string;
}

export interface Project {
  id: string;
  title: string;
  location: string;
  category: string;
  image: string;
  summary: string;
}

export type ProductTrackState =
  | 'Payment Submitted'
  | 'Payment Confirmed'
  | 'In Workshop'
  | 'Finishing & QC'
  | 'Out for Delivery'
  | 'Delivered';

export interface OrderItem {
  productId: string;
  name: string;
  price: number;
  qty: number;
  image: string;
  trackingCode?: string;
  itemState?: ProductTrackState;
}

export type OrderStatus = 'Pending' | 'In Production' | 'Out for Delivery' | 'Delivered' | 'Cancelled';

export interface Order {
  id: string;
  createdAt: string;
  customerName: string;
  phone: string;
  email: string;
  address: string;
  city: string;
  paymentMethod: string;
  paymentAccountUsed?: string;
  paymentStatus?: 'Awaiting Confirmation' | 'Confirmed';
  accountId?: string;
  notes: string;
  items: OrderItem[];
  subtotal: number;
  deliveryFee: number;
  total: number;
  status: OrderStatus;
}

export interface CustomRequest {
  id: string;
  createdAt: string;
  name: string;
  phone: string;
  email: string;
  furnitureType: string;
  dimensions: string;
  materialColor: string;
  budget: string;
  notes: string;
  referenceImage?: string;
  status: 'New' | 'Quoted' | 'In Progress' | 'Completed';
}

export interface Subscriber {
  email: string;
  subscribedAt: string;
}

export interface CustomerAccount {
  id: string;
  name: string;
  email: string;
  phone: string;
  passwordHash: string;
  passwordSalt: string;
  createdAt: string;
  failedAttempts: number;
  lockedUntil?: number;
}

export interface RecoveryMessage {
  id: string;
  accountId: string;
  email: string;
  customerName: string;
  pin: string;
  message: string;
  createdAt: string;
  used: boolean;
}

export interface StoreData {
  siteConfig: SiteConfig;
  categories: Category[];
  products: Product[];
  projects: Project[];
  orders: Order[];
  customRequests: CustomRequest[];
  subscribers: Subscriber[];
  accounts: CustomerAccount[];
  recoveryMessages: RecoveryMessage[];
}

export interface CartItem {
  productId: string;
  qty: number;
}

export type PageView =
  | 'home'
  | 'furniture'
  | 'custom-order'
  | 'projects'
  | 'about'
  | 'contact'
  | 'track-order';

export type ModalType =
  | { type: 'none' }
  | { type: 'product'; productId: string }
  | { type: 'checkout' }
  | { type: 'auth'; initialTab?: 'signin' | 'signup' | 'forgot' }
  | { type: 'track-order'; initialOrderId?: string }
  | { type: 'custom-order' }
  | { type: 'projects' }
  | { type: 'about' }
  | { type: 'contact' }
  | { type: 'admin' };

export type AdminTab =
  | 'overview'
  | 'products'
  | 'categories'
  | 'orders'
  | 'requests'
  | 'accounts'
  | 'payments'
  | 'projects'
  | 'subscribers'
  | 'settings';
