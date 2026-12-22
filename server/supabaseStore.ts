import crypto from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import type { SupabaseClient } from '@supabase/supabase-js';
import {
  DEFAULT_DATA,
  DEFAULT_RECOVERY_PIN,
  HERO_DEFAULT_IMAGE,
  deepClone,
} from '../src/data/defaultData.ts';
import type {
  BankAccount,
  Category,
  CustomerAccount,
  CustomRequest,
  Order,
  OrderItem,
  PaymentGateway,
  Product,
  ProductSection,
  Project,
  RecoveryMessage,
  SiteConfig,
  StoreData,
  Subscriber,
} from '../src/types.ts';

const EPHEMERAL_SESSION_SECRET = crypto.randomBytes(32).toString('hex');
let localClaimedAdminHash: string | null = null;

function getSessionSecret(): string {
  const explicit = process.env.SESSION_SECRET?.trim();
  if (explicit) return explicit;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() || '';
  const adminPass = process.env.ADMIN_PASSWORD?.trim() || '';
  if (serviceKey || adminPass) {
    return crypto
      .createHmac('sha256', `${serviceKey}:${adminPass}`)
      .update('norvik-session-token-v1')
      .digest('hex');
  }
  return EPHEMERAL_SESSION_SECRET;
}

let cachedSupabaseClient: { key: string; client: SupabaseClient } | null = null;

function formatSupabaseError(err: { message?: string; details?: string; code?: string } | null | undefined): string {
  if (!err) return 'Unknown Supabase database error.';
  const msg = String(err.message || err.details || 'Database request failed');
  if (/fetch failed|cancelled|aborted|enotfound|econnreset|etimedout/i.test(msg)) {
    return 'Unable to reach Supabase right now. Check your SUPABASE_URL, network connection, or whether your Supabase project is paused.';
  }
  return msg;
}

export function getSupabaseClient(): SupabaseClient | null {
  const url = process.env.SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !key) return null;
  let baseUrl: string;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    baseUrl = parsed.origin;
  } catch {
    return null;
  }
  const cacheKey = `${baseUrl}|${key}`;
  if (cachedSupabaseClient && cachedSupabaseClient.key === cacheKey) {
    return cachedSupabaseClient.client;
  }
  const client = createClient(baseUrl, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
    global: {
      fetch: async (input, init) => {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 8000);
        try {
          return await fetch(input, {
            ...init,
            signal: init?.signal || controller.signal,
          });
        } finally {
          clearTimeout(timeoutId);
        }
      },
    },
  });
  cachedSupabaseClient = { key: cacheKey, client };
  return client;
}

// ==================== PASSWORD & TOKEN CRYPTO HELPERS ====================
function hashScrypt(password: string, existingSalt?: string): { hash: string; salt: string } {
  const salt = existingSalt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return { hash: `scrypt:${derived}`, salt };
}

function timingSafeMatch(a: string, b: string): boolean {
  const aBuf = crypto.createHash('sha256').update(a).digest();
  const bBuf = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(aBuf, bBuf);
}

function verifyStoredPassword(password: string, salt: string, storedHash: string): boolean {
  if (!storedHash || !salt) return false;
  if (storedHash.startsWith('scrypt:')) {
    const expected = hashScrypt(password, salt).hash;
    return timingSafeMatch(expected, storedHash);
  }
  // Support legacy client SHA-256 hashes seamlessly
  const legacyDigest = crypto.createHash('sha256').update(`${salt}:${password}`).digest('hex');
  return timingSafeMatch(legacyDigest, storedHash);
}

function validateStrongPassword(password: string): boolean {
  return (
    typeof password === 'string' &&
    password.length >= 8 &&
    /[A-Z]/.test(password) &&
    /[a-z]/.test(password) &&
    /[0-9]/.test(password) &&
    /[^A-Za-z0-9]/.test(password)
  );
}

interface TokenPayload {
  sub: string;
  role: 'admin' | 'customer';
  email?: string;
  exp: number;
}

function signToken(payload: Omit<TokenPayload, 'exp'>, ttlSeconds = 60 * 60 * 12): string {
  const full: TokenPayload = {
    ...payload,
    exp: Math.floor(Date.now() / 1000) + ttlSeconds,
  };
  const encoded = Buffer.from(JSON.stringify(full)).toString('base64url');
  const sig = crypto.createHmac('sha256', getSessionSecret()).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyToken(authHeader?: string | null): TokenPayload | null {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0) return null;
  const encoded = token.slice(0, dotIdx);
  const sig = token.slice(dotIdx + 1);
  const expectedSig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');
  if (!timingSafeMatch(sig, expectedSig)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as TokenPayload;
    if (!parsed || typeof parsed.exp !== 'number' || parsed.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function generateTrackingCode(orderId: string, index: number): string {
  const base = orderId.replace(/[^A-Z0-9]/gi, '').slice(-6) || 'NORVIK';
  const rand = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `TRK-${base}-${String(index + 1).padStart(2, '0')}${rand}`;
}

function sanitizeExternalUrl(url?: string): string | undefined {
  if (!url) return undefined;
  try {
    const parsed = new URL(url.trim());
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') return parsed.toString();
    return undefined;
  } catch {
    return undefined;
  }
}

function normalizePhone(phone: string): string {
  return phone.replace(/\s+/g, '').replace(/[^+\d]/g, '').toLowerCase();
}

// ==================== SUPABASE ROW MAPPERS ====================
function mapSiteConfig(
  row: Record<string, unknown> | null,
  banks: BankAccount[],
  gateways: PaymentGateway[]
): SiteConfig {
  const def = deepClone(DEFAULT_DATA.siteConfig);
  if (!row) {
    return {
      ...def,
      bankAccounts: banks,
      paymentGateways: gateways,
    };
  }
  const heroSlides = Array.isArray(row.hero_slides) && row.hero_slides.length
    ? (row.hero_slides as SiteConfig['heroSlides'])
    : def.heroSlides;
  const craftsmanshipImages =
    Array.isArray(row.craftsmanship_images) && row.craftsmanship_images.length
      ? (row.craftsmanship_images as SiteConfig['craftsmanshipImages'])
      : def.craftsmanshipImages;

  return {
    brandName: String(row.brand_name || def.brandName),
    subBrand: String(row.sub_brand || def.subBrand),
    phone: String(row.phone || def.phone),
    whatsapp: String(row.whatsapp || def.whatsapp),
    hours: String(row.hours || def.hours),
    slogan: String(row.slogan || def.slogan),
    footerSlogan: String(row.footer_slogan || def.footerSlogan),
    address: String(row.address || def.address),
    email: String(row.email || def.email),
    recoveryPin: String(row.recovery_pin || def.recoveryPin || DEFAULT_RECOVERY_PIN),
    bankAccounts: banks,
    paymentGateways: gateways,
    heroSlides: heroSlides.map((s, idx) =>
      idx === 0 && !s.image ? { ...s, image: HERO_DEFAULT_IMAGE } : s
    ),
    craftsmanshipTitle: String(row.craftsmanship_title || def.craftsmanshipTitle),
    craftsmanshipDesc: String(row.craftsmanship_desc || def.craftsmanshipDesc),
    craftsmanshipImages,
  };
}

function mapOrders(
  orderRows: Array<Record<string, unknown>>,
  itemRows: Array<Record<string, unknown>>
): Order[] {
  const byOrder = new Map<string, OrderItem[]>();
  for (const r of itemRows) {
    const orderId = String(r.order_id);
    const list = byOrder.get(orderId) || [];
    list.push({
      productId: String(r.product_id || ''),
      name: String(r.name),
      price: Number(r.price || 0),
      qty: Number(r.qty || 1),
      image: String(r.image || ''),
      trackingCode: r.tracking_code ? String(r.tracking_code) : undefined,
      itemState: (r.item_state ? String(r.item_state) : 'Payment Submitted') as OrderItem['itemState'],
    });
    byOrder.set(orderId, list);
  }

  return orderRows.map((o) => ({
    id: String(o.id),
    createdAt: String(o.created_at || new Date().toISOString()),
    customerName: String(o.customer_name),
    phone: String(o.phone),
    email: String(o.email || ''),
    address: String(o.address),
    city: String(o.city),
    paymentMethod: String(o.payment_method),
    paymentAccountUsed: o.payment_account_used ? String(o.payment_account_used) : undefined,
    paymentStatus: (o.payment_status ? String(o.payment_status) : 'Awaiting Confirmation') as Order['paymentStatus'],
    accountId: o.account_id ? String(o.account_id) : undefined,
    notes: String(o.notes || ''),
    items: byOrder.get(String(o.id)) || [],
    subtotal: Number(o.subtotal || 0),
    deliveryFee: Number(o.delivery_fee || 0),
    total: Number(o.total || 0),
    status: (o.status ? String(o.status) : 'Pending') as Order['status'],
  }));
}

async function seedCatalogToSupabase(
  sb: SupabaseClient,
  data: StoreData,
  preserveAdminHash = true
): Promise<{ ok: boolean; error?: string }> {
  let existingAdminHash: string | null = null;
  if (preserveAdminHash) {
    const { data: cfgRow, error: cfgErr } = await sb
      .from('site_config')
      .select('admin_passcode_hash')
      .eq('id', 'default')
      .maybeSingle();
    if (cfgErr && cfgErr.code !== '42703') {
      return { ok: false, error: formatSupabaseError(cfgErr) };
    }
    if (!cfgErr && cfgRow && typeof cfgRow.admin_passcode_hash === 'string') {
      existingAdminHash = cfgRow.admin_passcode_hash;
    }
  }

  const cfgPayload: Record<string, unknown> = {
    id: 'default',
    brand_name: data.siteConfig.brandName,
    sub_brand: data.siteConfig.subBrand,
    phone: data.siteConfig.phone,
    whatsapp: data.siteConfig.whatsapp,
    hours: data.siteConfig.hours,
    slogan: data.siteConfig.slogan,
    footer_slogan: data.siteConfig.footerSlogan,
    address: data.siteConfig.address,
    email: data.siteConfig.email,
    recovery_pin: data.siteConfig.recoveryPin || DEFAULT_RECOVERY_PIN,
    hero_slides: data.siteConfig.heroSlides,
    craftsmanship_title: data.siteConfig.craftsmanshipTitle,
    craftsmanship_desc: data.siteConfig.craftsmanshipDesc,
    craftsmanship_images: data.siteConfig.craftsmanshipImages,
  };
  if (existingAdminHash) {
    cfgPayload.admin_passcode_hash = existingAdminHash;
  }

  const { error: upsertCfgErr } = await sb.from('site_config').upsert(cfgPayload);
  if (upsertCfgErr) {
    if (upsertCfgErr.code === '42703') {
      delete cfgPayload.admin_passcode_hash;
      const { error: retryCfgErr } = await sb.from('site_config').upsert(cfgPayload);
      if (retryCfgErr) {
        return { ok: false, error: formatSupabaseError(retryCfgErr) };
      }
    } else {
      return { ok: false, error: formatSupabaseError(upsertCfgErr) };
    }
  }

  if (data.siteConfig.bankAccounts.length) {
    const { error } = await sb.from('bank_accounts').upsert(
      data.siteConfig.bankAccounts.map((b) => ({
        id: b.id,
        bank_name: b.bankName,
        account_name: b.accountName,
        account_number: b.accountNumber,
        instructions: b.instructions || null,
        active: b.active,
      }))
    );
    if (error) return { ok: false, error: formatSupabaseError(error) };
  }

  if (data.siteConfig.paymentGateways.length) {
    const { error } = await sb.from('payment_gateways').upsert(
      data.siteConfig.paymentGateways.map((g) => ({
        id: g.id,
        name: g.name,
        payment_link: g.paymentLink,
        instructions: g.instructions || null,
        active: g.active,
      }))
    );
    if (error) return { ok: false, error: formatSupabaseError(error) };
  }

  if (data.categories.length) {
    const { error } = await sb.from('categories').upsert(
      data.categories.map((c, idx) => ({
        id: c.id,
        name: c.name,
        image: c.image,
        sort_order: idx,
      }))
    );
    if (error) return { ok: false, error: formatSupabaseError(error) };
  }

  const validCategoryIds = new Set((data.categories || []).map((c) => c.id));
  if (data.products.length) {
    const { error: prodErr } = await sb.from('products').upsert(
      data.products.map((p) => ({
        id: p.id,
        name: p.name,
        category_id: p.category && validCategoryIds.has(p.category) ? p.category : null,
        price: p.price,
        featured: p.featured,
        sections: p.sections && p.sections.length ? p.sections : ['all-products'],
        dimensions: p.dimensions,
        material: p.material,
        description: p.description,
        image: p.image,
      }))
    );
    if (prodErr) {
      return { ok: false, error: formatSupabaseError(prodErr) };
    }
  }

  if (data.projects.length) {
    const { error } = await sb.from('projects').upsert(
      data.projects.map((proj) => ({
        id: proj.id,
        title: proj.title,
        location: proj.location,
        category: proj.category,
        image: proj.image,
        summary: proj.summary,
      }))
    );
    if (error) return { ok: false, error: formatSupabaseError(error) };
  }

  return { ok: true };
}

async function ensureSeeded(sb: SupabaseClient): Promise<{ ok: boolean; error?: string }> {
  const [prodCheck, catCheck] = await Promise.all([
    sb.from('products').select('id', { count: 'exact', head: true }),
    sb.from('categories').select('id', { count: 'exact', head: true }),
  ]);
  if (prodCheck.error || catCheck.error) {
    return {
      ok: false,
      error: formatSupabaseError(prodCheck.error || catCheck.error),
    };
  }
  if ((prodCheck.count || 0) === 0 && (catCheck.count || 0) === 0) {
    return await seedCatalogToSupabase(sb, deepClone(DEFAULT_DATA), true);
  }
  return { ok: true };
}

async function getClaimedAdminHash(sb: SupabaseClient | null): Promise<string | null> {
  if (sb) {
    const { data, error } = await sb
      .from('site_config')
      .select('admin_passcode_hash')
      .eq('id', 'default')
      .maybeSingle();
    if (!error && data && typeof data.admin_passcode_hash === 'string' && data.admin_passcode_hash) {
      return data.admin_passcode_hash;
    }
  }
  return localClaimedAdminHash;
}

async function setClaimedAdminHash(sb: SupabaseClient | null, hash: string): Promise<void> {
  localClaimedAdminHash = hash;
  if (sb) {
    await sb
      .from('site_config')
      .upsert({ id: 'default', admin_passcode_hash: hash }, { onConflict: 'id' });
  }
}

async function syncTableDeletions(
  sb: SupabaseClient,
  table: string,
  pkColumn: string,
  keepIds: Array<string>
): Promise<void> {
  const { data: existingRows, error } = await sb.from(table).select(pkColumn);
  if (error || !existingRows || !existingRows.length) return;
  const keepSet = new Set(keepIds);
  const toDelete = existingRows
    .map((r) => String((r as unknown as Record<string, unknown>)[pkColumn]))
    .filter((id) => !keepSet.has(id));
  if (toDelete.length) {
    await sb.from(table).delete().in(pkColumn, toDelete);
  }
}

// ==================== API ROUTER ====================
export interface ApiResponse {
  status: number;
  data: unknown;
}

export async function handleApiRequest(
  method: string,
  rawPath: string,
  body: Record<string, unknown> | null,
  authHeader?: string | null,
  queryParams?: URLSearchParams
): Promise<ApiResponse> {
  const path = rawPath.replace(/\/+$/, '') || '/';
  const sb = getSupabaseClient();

  try {
    // 1. HEALTH CHECK
    if (method === 'GET' && path === '/api/health') {
      return {
        status: 200,
        data: {
          ok: true,
          configured: Boolean(sb),
          storageMode: sb ? 'supabase' : 'local',
        },
      };
    }

    // 2. ADMIN STATUS / CLAIM / LOGIN (Works both in local fallback & Supabase)
    if (method === 'GET' && path === '/api/admin/status') {
      const envPass = process.env.ADMIN_PASSWORD?.trim();
      const claimed = await getClaimedAdminHash(sb);
      return {
        status: 200,
        data: {
          configured: Boolean(sb),
          hasPasscode: Boolean(envPass || claimed),
          usingEnvPasscode: Boolean(envPass),
        },
      };
    }

    if (method === 'POST' && path === '/api/admin/claim') {
      const envPass = process.env.ADMIN_PASSWORD?.trim();
      if (envPass) {
        return {
          status: 403,
          data: { error: 'Administrator password is already configured in environment variables.' },
        };
      }
      const existingClaimed = await getClaimedAdminHash(sb);
      if (existingClaimed) {
        return {
          status: 409,
          data: { error: 'Administrator password has already been claimed. Please sign in.' },
        };
      }
      const chosen = String(body?.password || '').trim();
      if (chosen.length < 6) {
        return {
          status: 400,
          data: { error: 'Choose an administrator password of at least 6 characters.' },
        };
      }
      const { hash, salt } = hashScrypt(chosen);
      await setClaimedAdminHash(sb, `${salt}:${hash}`);
      const token = signToken({ sub: 'admin', role: 'admin' });
      return { status: 200, data: { token } };
    }

    if (method === 'POST' && path === '/api/admin/login') {
      const candidate = String(body?.password || '');
      const envPass = process.env.ADMIN_PASSWORD?.trim();
      if (envPass) {
        if (!timingSafeMatch(candidate, envPass)) {
          return { status: 401, data: { error: 'Incorrect administrator password.' } };
        }
        const token = signToken({ sub: 'admin', role: 'admin' });
        return { status: 200, data: { token } };
      }
      const claimed = await getClaimedAdminHash(sb);
      if (!claimed) {
        return { status: 400, data: { error: 'No administrator password set yet. Complete initial setup first.' } };
      }
      const colonIdx = claimed.indexOf(':');
      if (colonIdx <= 0) {
        return { status: 401, data: { error: 'Invalid stored administrator credential.' } };
      }
      const salt = claimed.slice(0, colonIdx);
      const hash = claimed.slice(colonIdx + 1);
      if (!verifyStoredPassword(candidate, salt, hash)) {
        return { status: 401, data: { error: 'Incorrect administrator password.' } };
      }
      const token = signToken({ sub: 'admin', role: 'admin' });
      return { status: 200, data: { token } };
    }

    // All remaining persistence routes require configured Supabase
    if (!sb) {
      return {
        status: 503,
        data: {
          configured: false,
          error: 'Supabase environment variables (SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY) are not configured yet.',
        },
      };
    }

    // 3. PUBLIC STORE CATALOG
    if (method === 'GET' && path === '/api/store') {
      const seedRes = await ensureSeeded(sb);
      if (!seedRes.ok) {
        return {
          status: 503,
          data: {
            configured: false,
            unreachable: true,
            error: seedRes.error,
          },
        };
      }
      const [cfgRes, bankRes, gwRes, catRes, prodRes, projRes] = await Promise.all([
        sb.from('site_config').select('*').eq('id', 'default').maybeSingle(),
        sb.from('bank_accounts').select('*').eq('active', true).order('created_at', { ascending: false }),
        sb.from('payment_gateways').select('*').eq('active', true).order('created_at', { ascending: false }),
        sb.from('categories').select('*').order('sort_order', { ascending: true }),
        sb.from('products').select('*').order('created_at', { ascending: false }),
        sb.from('projects').select('*').order('created_at', { ascending: false }),
      ]);
      const readErr = cfgRes.error || catRes.error || prodRes.error || projRes.error || bankRes.error || gwRes.error;
      if (readErr) {
        return {
          status: 503,
          data: {
            configured: false,
            unreachable: true,
            error: formatSupabaseError(readErr),
          },
        };
      }

      const banks: BankAccount[] = (bankRes.data || []).map((b) => ({
        id: String(b.id),
        bankName: String(b.bank_name),
        accountName: String(b.account_name),
        accountNumber: String(b.account_number),
        instructions: b.instructions ? String(b.instructions) : undefined,
        active: Boolean(b.active),
      }));

      const gateways: PaymentGateway[] = (gwRes.data || []).map((g) => ({
        id: String(g.id),
        name: String(g.name),
        paymentLink: String(g.payment_link),
        instructions: g.instructions ? String(g.instructions) : undefined,
        active: Boolean(g.active),
      }));

      const categories: Category[] = (catRes.data || []).map((c) => ({
        id: String(c.id),
        name: String(c.name),
        image: String(c.image),
      }));

      const products: Product[] = (prodRes.data || []).map((p) => ({
        id: String(p.id),
        name: String(p.name),
        category: String(p.category_id || 'sofas'),
        price: Number(p.price || 0),
        featured: Boolean(p.featured),
        sections: (Array.isArray(p.sections) ? p.sections : ['all-products']) as ProductSection[],
        dimensions: String(p.dimensions || ''),
        material: String(p.material || ''),
        description: String(p.description || ''),
        image: String(p.image),
      }));

      const projects: Project[] = (projRes.data || []).map((pr) => ({
        id: String(pr.id),
        title: String(pr.title),
        location: String(pr.location),
        category: String(pr.category),
        image: String(pr.image),
        summary: String(pr.summary || ''),
      }));

      const siteConfig = mapSiteConfig(cfgRes.data, banks, gateways);
      // Never leak recoveryPin in unauthenticated public response
      siteConfig.recoveryPin = '';

      const publicStore: StoreData = {
        siteConfig,
        categories,
        products,
        projects,
        orders: [],
        customRequests: [],
        subscribers: [],
        accounts: [],
        recoveryMessages: [],
      };

      return { status: 200, data: { configured: true, store: publicStore } };
    }

    // 4. PUBLIC ORDER CREATION (Server-recomputed prices & tracking codes)
    if (method === 'POST' && path === '/api/orders') {
      const customerName = String(body?.customerName || '').trim();
      const phone = String(body?.phone || '').trim();
      const email = String(body?.email || '').trim();
      const address = String(body?.address || '').trim();
      const city = String(body?.city || '').trim();
      const paymentMethod = String(body?.paymentMethod || 'Direct Bank Transfer').trim();
      const paymentAccountUsed = body?.paymentAccountUsed ? String(body.paymentAccountUsed).trim() : undefined;
      const notes = String(body?.notes || '').trim();
      const rawItems = Array.isArray(body?.items) ? body.items : [];

      if (!customerName || !phone || !address || !city || rawItems.length === 0) {
        return { status: 400, data: { error: 'Customer details, address, and cart items are required.' } };
      }

      const requestedIds = rawItems.map((i) => String((i as Record<string, unknown>).productId || ''));
      const { data: dbProducts, error: prodErr } = await sb
        .from('products')
        .select('id, name, price, image')
        .in('id', requestedIds);

      if (prodErr || !dbProducts || dbProducts.length === 0) {
        return { status: 400, data: { error: 'One or more cart items could not be verified.' } };
      }

      const prodMap = new Map<string, { id: string; name: string; price: number; image: string }>();
      for (const p of dbProducts) {
        prodMap.set(String(p.id), {
          id: String(p.id),
          name: String(p.name),
          price: Number(p.price || 0),
          image: String(p.image || ''),
        });
      }

      const orderId = 'NRV-' + crypto.randomInt(100000, 999999);
      let subtotal = 0;
      const items: OrderItem[] = [];

      rawItems.forEach((raw, idx) => {
        const obj = raw as Record<string, unknown>;
        const prod = prodMap.get(String(obj.productId || ''));
        const qty = Math.max(1, Math.min(50, Math.floor(Number(obj.qty || 1))));
        if (!prod) return;
        subtotal += prod.price * qty;
        items.push({
          productId: prod.id,
          name: prod.name,
          price: prod.price,
          qty,
          image: prod.image,
          trackingCode: generateTrackingCode(orderId, idx),
          itemState: 'Payment Submitted',
        });
      });

      if (items.length === 0) {
        return { status: 400, data: { error: 'No valid products found in order.' } };
      }

      const deliveryFee = city === 'Lagos' ? 15000 : city === 'Abuja / PH' ? 35000 : 45000;
      const total = subtotal + deliveryFee;

      const tokenPayload = verifyToken(authHeader);
      const accountId = tokenPayload?.role === 'customer' ? tokenPayload.sub : undefined;
      const createdAt = new Date().toISOString();

      const { error: orderInsertErr } = await sb.from('orders').insert({
        id: orderId,
        account_id: accountId || null,
        customer_name: customerName,
        phone,
        email,
        address,
        city,
        payment_method: paymentMethod,
        payment_account_used: paymentAccountUsed || null,
        payment_status: 'Awaiting Confirmation',
        notes,
        subtotal,
        delivery_fee: deliveryFee,
        total,
        status: 'Pending',
        created_at: createdAt,
      });

      if (orderInsertErr) {
        return { status: 500, data: { error: 'Could not save order to database.' } };
      }

      await sb.from('order_items').insert(
        items.map((it) => ({
          order_id: orderId,
          product_id: it.productId,
          name: it.name,
          price: it.price,
          qty: it.qty,
          image: it.image,
          tracking_code: it.trackingCode,
          item_state: it.itemState || 'Payment Submitted',
        }))
      );

      const createdOrder: Order = {
        id: orderId,
        createdAt,
        customerName,
        phone,
        email,
        address,
        city,
        paymentMethod,
        paymentAccountUsed,
        paymentStatus: 'Awaiting Confirmation',
        accountId,
        notes,
        items,
        subtotal,
        deliveryFee,
        total,
        status: 'Pending',
      };

      return { status: 201, data: { order: createdOrder } };
    }

    // 5. PUBLIC ORDER TRACKING LOOKUP
    if (method === 'GET' && path === '/api/orders/track') {
      const q = String(queryParams?.get('q') || '').trim();
      if (q.length < 4) {
        return { status: 200, data: { order: null } };
      }

      let orderRow: Record<string, unknown> | null = null;
      const qUpper = q.toUpperCase();

      // Match Order ID (exact)
      const { data: byId } = await sb.from('orders').select('*').ilike('id', qUpper).maybeSingle();
      if (byId) {
        orderRow = byId;
      }

      // Match Product Tracking Code (exact)
      if (!orderRow) {
        const { data: itemMatch } = await sb
          .from('order_items')
          .select('order_id')
          .ilike('tracking_code', qUpper)
          .maybeSingle();
        if (itemMatch?.order_id) {
          const { data: byItemOrder } = await sb
            .from('orders')
            .select('*')
            .eq('id', String(itemMatch.order_id))
            .maybeSingle();
          if (byItemOrder) orderRow = byItemOrder;
        }
      }

      // Match Phone Number (exact normalized digits)
      if (!orderRow) {
        const normQ = normalizePhone(q);
        if (normQ.length >= 7) {
          const { data: recentOrders } = await sb
            .from('orders')
            .select('*')
            .order('created_at', { ascending: false })
            .limit(200);
          const matchPhone = (recentOrders || []).find((o) => normalizePhone(String(o.phone || '')) === normQ);
          if (matchPhone) orderRow = matchPhone;
        }
      }

      if (!orderRow) {
        return { status: 200, data: { order: null } };
      }

      const { data: items } = await sb
        .from('order_items')
        .select('*')
        .eq('order_id', String(orderRow.id));

      const mapped = mapOrders([orderRow], items || [])[0];
      return { status: 200, data: { order: mapped } };
    }

    // 6. CUSTOM DESIGN REQUEST SUBMISSION
    if (method === 'POST' && path === '/api/custom-requests') {
      const name = String(body?.name || '').trim();
      const phone = String(body?.phone || '').trim();
      const email = String(body?.email || '').trim();
      const furnitureType = String(body?.furnitureType || '').trim();
      const dimensions = String(body?.dimensions || '').trim();
      const materialColor = String(body?.materialColor || '').trim();
      const budget = String(body?.budget || '').trim();
      const notes = String(body?.notes || '').trim();
      const refRaw = typeof body?.referenceImage === 'string' ? body.referenceImage : undefined;
      const referenceImage =
        refRaw && (refRaw.startsWith('data:image/') || sanitizeExternalUrl(refRaw))
          ? refRaw.slice(0, 1_500_000)
          : undefined;

      if (!name || !phone || !furnitureType || !notes) {
        return { status: 400, data: { error: 'Please complete all required custom design fields.' } };
      }

      const reqObj: CustomRequest = {
        id: 'CST-' + crypto.randomInt(10000, 99999),
        createdAt: new Date().toISOString(),
        name,
        phone,
        email,
        furnitureType,
        dimensions,
        materialColor,
        budget,
        notes,
        referenceImage,
        status: 'New',
      };

      const { error } = await sb.from('custom_requests').insert({
        id: reqObj.id,
        name: reqObj.name,
        phone: reqObj.phone,
        email: reqObj.email,
        furniture_type: reqObj.furnitureType,
        dimensions: reqObj.dimensions,
        material_color: reqObj.materialColor,
        budget: reqObj.budget,
        notes: reqObj.notes,
        reference_image: reqObj.referenceImage || null,
        status: reqObj.status,
        created_at: reqObj.createdAt,
      });

      if (error) return { status: 500, data: { error: 'Could not save custom request.' } };
      return { status: 201, data: { request: reqObj } };
    }

    // 7. NEWSLETTER SUBSCRIPTION
    if (method === 'POST' && path === '/api/subscribers') {
      const email = String(body?.email || '').trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return { status: 400, data: { error: 'Please enter a valid email address.' } };
      }
      const subscribedAt = new Date().toISOString();
      await sb.from('subscribers').upsert({ email, subscribed_at: subscribedAt });
      return { status: 201, data: { ok: true } };
    }

    // 8. CLIENT AUTH: SIGN UP
    if (method === 'POST' && path === '/api/auth/signup') {
      const name = String(body?.name || '').trim();
      const email = String(body?.email || '').trim().toLowerCase();
      const phone = String(body?.phone || '').trim();
      const password = String(body?.password || '');

      if (!name || !email || !phone) {
        return { status: 400, data: { error: 'Full name, email, and phone number are required.' } };
      }
      if (!validateStrongPassword(password)) {
        return { status: 400, data: { error: 'Password must satisfy all 5 strong password policy rules.' } };
      }

      const { data: existing } = await sb
        .from('customer_accounts')
        .select('id')
        .eq('email', email)
        .maybeSingle();
      if (existing) {
        return { status: 409, data: { error: 'An account with this email address already exists.' } };
      }

      const { hash, salt } = hashScrypt(password);
      const id = 'ACC-' + crypto.randomInt(100000, 999999);
      const createdAt = new Date().toISOString();

      const { error } = await sb.from('customer_accounts').insert({
        id,
        name,
        email,
        phone,
        password_hash: hash,
        password_salt: salt,
        failed_attempts: 0,
        locked_until: null,
        created_at: createdAt,
      });

      if (error) return { status: 500, data: { error: 'Could not create account.' } };

      const account: CustomerAccount = {
        id,
        name,
        email,
        phone,
        passwordHash: '',
        passwordSalt: '',
        createdAt,
        failedAttempts: 0,
      };
      const token = signToken({ sub: id, role: 'customer', email });
      return { status: 201, data: { account, token, orders: [] } };
    }

    // 9. CLIENT AUTH: SIGN IN (With 5-attempt 5-minute lock)
    if (method === 'POST' && path === '/api/auth/signin') {
      const identifier = String(body?.identifier || '').trim().toLowerCase();
      const password = String(body?.password || '');
      const cleanPhone = normalizePhone(identifier);

      const { data: accounts } = await sb.from('customer_accounts').select('*');
      const accRow = (accounts || []).find(
        (a) =>
          String(a.email || '').toLowerCase() === identifier ||
          (cleanPhone && normalizePhone(String(a.phone || '')) === cleanPhone)
      );

      if (!accRow) {
        return { status: 401, data: { error: 'No account found with that email or phone number.' } };
      }

      const now = Date.now();
      const lockedUntil = accRow.locked_until ? Number(accRow.locked_until) : undefined;
      if (lockedUntil && now < lockedUntil) {
        return {
          status: 423,
          data: {
            lockedUntil,
            error: 'Account temporarily locked due to 5 failed trials. Try again later or reset password.',
          },
        };
      }

      const valid = verifyStoredPassword(
        password,
        String(accRow.password_salt || ''),
        String(accRow.password_hash || '')
      );

      if (!valid) {
        const prevFails = lockedUntil && now >= lockedUntil ? 0 : Number(accRow.failed_attempts || 0);
        const nextFails = prevFails + 1;
        const shouldLock = nextFails >= 5;
        const nextLockedUntil = shouldLock ? now + 5 * 60 * 1000 : null;

        await sb
          .from('customer_accounts')
          .update({ failed_attempts: nextFails, locked_until: nextLockedUntil })
          .eq('id', String(accRow.id));

        return {
          status: shouldLock ? 423 : 401,
          data: {
            lockedUntil: nextLockedUntil || undefined,
            failedAttempts: nextFails,
            error: shouldLock
              ? 'Account locked for 5 minutes after 5 failed password attempts.'
              : `Incorrect password. ${5 - nextFails} attempt${5 - nextFails === 1 ? '' : 's'} remaining before 5-minute lock.`,
          },
        };
      }

      // Upgrade legacy SHA-256 hash to scrypt on valid login + reset lock
      const updates: Record<string, unknown> = { failed_attempts: 0, locked_until: null };
      if (!String(accRow.password_hash || '').startsWith('scrypt:')) {
        const upgraded = hashScrypt(password);
        updates.password_hash = upgraded.hash;
        updates.password_salt = upgraded.salt;
      }
      await sb.from('customer_accounts').update(updates).eq('id', String(accRow.id));

      const account: CustomerAccount = {
        id: String(accRow.id),
        name: String(accRow.name),
        email: String(accRow.email),
        phone: String(accRow.phone),
        passwordHash: '',
        passwordSalt: '',
        createdAt: String(accRow.created_at),
        failedAttempts: 0,
      };
      const token = signToken({ sub: account.id, role: 'customer', email: account.email });

      const { data: orderRows } = await sb
        .from('orders')
        .select('*')
        .or(`account_id.eq.${account.id},email.ilike.${account.email}`)
        .order('created_at', { ascending: false });

      let mappedOrders: Order[] = [];
      if (orderRows && orderRows.length) {
        const orderIds = orderRows.map((o) => String(o.id));
        const { data: itemRows } = await sb.from('order_items').select('*').in('order_id', orderIds);
        mappedOrders = mapOrders(orderRows, itemRows || []);
      }

      return { status: 200, data: { account, token, orders: mappedOrders } };
    }

    // 10. CLIENT AUTH: AUTHENTICATED ORDERS
    if (method === 'GET' && path === '/api/auth/orders') {
      const payload = verifyToken(authHeader);
      if (!payload || payload.role !== 'customer') {
        return { status: 401, data: { error: 'Unauthorized' } };
      }
      const { data: orderRows } = await sb
        .from('orders')
        .select('*')
        .or(`account_id.eq.${payload.sub},email.ilike.${payload.email || ''}`)
        .order('created_at', { ascending: false });

      if (!orderRows || !orderRows.length) {
        return { status: 200, data: { orders: [] } };
      }
      const orderIds = orderRows.map((o) => String(o.id));
      const { data: itemRows } = await sb.from('order_items').select('*').in('order_id', orderIds);
      return { status: 200, data: { orders: mapOrders(orderRows, itemRows || []) } };
    }

    // 11. CLIENT AUTH: FORGOTTEN PASSWORD REQUEST & RESET
    if (method === 'POST' && path === '/api/auth/forgot/request') {
      const email = String(body?.email || '').trim().toLowerCase();
      const { data: account } = await sb
        .from('customer_accounts')
        .select('id, name, email')
        .eq('email', email)
        .maybeSingle();

      if (!account) {
        return { status: 404, data: { error: 'No registered account found for that email address.' } };
      }

      const { data: cfgRow } = await sb
        .from('site_config')
        .select('recovery_pin')
        .eq('id', 'default')
        .maybeSingle();
      const pin = String(cfgRow?.recovery_pin || DEFAULT_RECOVERY_PIN);

      const recMsg: RecoveryMessage = {
        id: 'REC-' + crypto.randomInt(10000, 99999),
        accountId: String(account.id),
        email: String(account.email),
        customerName: String(account.name),
        pin,
        message: `NORVIK Security Desk automatically dispatched recovery PIN "${pin}" to verify your identity.`,
        createdAt: new Date().toISOString(),
        used: false,
      };

      await sb.from('recovery_messages').insert({
        id: recMsg.id,
        account_id: recMsg.accountId,
        email: recMsg.email,
        customer_name: recMsg.customerName,
        pin: recMsg.pin,
        message: recMsg.message,
        used: false,
        created_at: recMsg.createdAt,
      });

      return { status: 200, data: { recoveryMessage: recMsg } };
    }

    if (method === 'POST' && path === '/api/auth/forgot/reset') {
      const email = String(body?.email || '').trim().toLowerCase();
      const pin = String(body?.pin || '').trim();
      const newPassword = String(body?.newPassword || '');

      const { data: account } = await sb
        .from('customer_accounts')
        .select('id')
        .eq('email', email)
        .maybeSingle();

      if (!account) {
        return { status: 404, data: { error: 'Account not found.' } };
      }

      const { data: cfgRow } = await sb
        .from('site_config')
        .select('recovery_pin')
        .eq('id', 'default')
        .maybeSingle();
      const expectedPin = String(cfgRow?.recovery_pin || DEFAULT_RECOVERY_PIN);

      if (!timingSafeMatch(pin, expectedPin)) {
        return { status: 401, data: { error: 'Invalid recovery PIN. Enter the PIN sent to your account.' } };
      }

      if (!validateStrongPassword(newPassword)) {
        return { status: 400, data: { error: 'New password must satisfy all 5 strong password policy rules.' } };
      }

      const { hash, salt } = hashScrypt(newPassword);
      await sb
        .from('customer_accounts')
        .update({
          password_hash: hash,
          password_salt: salt,
          failed_attempts: 0,
          locked_until: null,
        })
        .eq('id', String(account.id));

      await sb
        .from('recovery_messages')
        .update({ used: true })
        .eq('account_id', String(account.id));

      return { status: 200, data: { ok: true } };
    }

    // 12. ADMIN PROTECTED ROUTES (/api/admin/*)
    if (path.startsWith('/api/admin/')) {
      const payload = verifyToken(authHeader);
      if (!payload || payload.role !== 'admin') {
        return { status: 401, data: { error: 'Administrator authentication required.' } };
      }

      if (method === 'POST' && path === '/api/admin/upload-image') {
        const dataUrl = String(body?.dataUrl || '').trim();
        const match = /^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=\s]+)$/i.exec(dataUrl);
        if (!match) {
          return {
            status: 400,
            data: { error: 'Only JPG, PNG, or WebP images can be uploaded.' },
          };
        }
        const rawMime = match[1].toLowerCase();
        const contentType = rawMime === 'image/jpg' ? 'image/jpeg' : rawMime;
        const ext = contentType === 'image/png' ? 'png' : contentType === 'image/webp' ? 'webp' : 'jpg';
        const base64Clean = match[2].replace(/\s+/g, '');
        const buffer = Buffer.from(base64Clean, 'base64');
        if (!buffer.length || buffer.length > 4 * 1024 * 1024) {
          return {
            status: 413,
            data: { error: 'Image must be smaller than 4 MB after compression.' },
          };
        }

        const rawFolder = String(body?.folder || 'products').toLowerCase();
        const folder =
          rawFolder === 'categories' || rawFolder === 'projects' ? rawFolder : 'products';
        const bucket = 'norvik-media';

        const { data: bucketInfo, error: bucketErr } = await sb.storage.getBucket(bucket);
        if (bucketErr || !bucketInfo) {
          const { error: createErr } = await sb.storage.createBucket(bucket, {
            public: true,
            fileSizeLimit: 4 * 1024 * 1024,
            allowedMimeTypes: ['image/jpeg', 'image/png', 'image/webp'],
          });
          if (createErr && !/already exists/i.test(String(createErr.message || ''))) {
            return {
              status: 503,
              data: { error: formatSupabaseError(createErr) },
            };
          }
        }

        const safeName = String(body?.fileName || 'image')
          .replace(/\.[^.]+$/, '')
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-+|-+$/g, '')
          .slice(0, 32) || 'photo';
        const objectPath = `${folder}/${Date.now()}-${crypto.randomBytes(4).toString('hex')}-${safeName}.${ext}`;

        const { error: uploadErr } = await sb.storage.from(bucket).upload(objectPath, buffer, {
          contentType,
          cacheControl: '31536000',
          upsert: false,
        });
        if (uploadErr) {
          return {
            status: 503,
            data: { error: formatSupabaseError(uploadErr) },
          };
        }

        const { data: pubData } = sb.storage.from(bucket).getPublicUrl(objectPath);
        return {
          status: 201,
          data: {
            url: pubData.publicUrl,
            storage: 'supabase',
          },
        };
      }

      if (method === 'GET' && path === '/api/admin/store') {
        const seedRes = await ensureSeeded(sb);
        if (!seedRes.ok) {
          return {
            status: 503,
            data: { error: seedRes.error },
          };
        }
        const [
          cfgRes,
          bankRes,
          gwRes,
          catRes,
          prodRes,
          projRes,
          orderRes,
          itemRes,
          reqRes,
          subRes,
          accRes,
          recRes,
        ] = await Promise.all([
          sb.from('site_config').select('*').eq('id', 'default').maybeSingle(),
          sb.from('bank_accounts').select('*').order('created_at', { ascending: false }),
          sb.from('payment_gateways').select('*').order('created_at', { ascending: false }),
          sb.from('categories').select('*').order('sort_order', { ascending: true }),
          sb.from('products').select('*').order('created_at', { ascending: false }),
          sb.from('projects').select('*').order('created_at', { ascending: false }),
          sb.from('orders').select('*').order('created_at', { ascending: false }),
          sb.from('order_items').select('*').order('created_at', { ascending: true }),
          sb.from('custom_requests').select('*').order('created_at', { ascending: false }),
          sb.from('subscribers').select('*').order('subscribed_at', { ascending: false }),
          sb.from('customer_accounts').select('id, name, email, phone, created_at, failed_attempts, locked_until').order('created_at', { ascending: false }),
          sb.from('recovery_messages').select('*').order('created_at', { ascending: false }),
        ]);
        const adminReadErr = cfgRes.error || catRes.error || prodRes.error || projRes.error || orderRes.error;
        if (adminReadErr) {
          return { status: 503, data: { error: formatSupabaseError(adminReadErr) } };
        }

        const banks: BankAccount[] = (bankRes.data || []).map((b) => ({
          id: String(b.id),
          bankName: String(b.bank_name),
          accountName: String(b.account_name),
          accountNumber: String(b.account_number),
          instructions: b.instructions ? String(b.instructions) : undefined,
          active: Boolean(b.active),
        }));

        const gateways: PaymentGateway[] = (gwRes.data || []).map((g) => ({
          id: String(g.id),
          name: String(g.name),
          paymentLink: String(g.payment_link),
          instructions: g.instructions ? String(g.instructions) : undefined,
          active: Boolean(g.active),
        }));

        const categories: Category[] = (catRes.data || []).map((c) => ({
          id: String(c.id),
          name: String(c.name),
          image: String(c.image),
        }));

        const products: Product[] = (prodRes.data || []).map((p) => ({
          id: String(p.id),
          name: String(p.name),
          category: String(p.category_id || 'sofas'),
          price: Number(p.price || 0),
          featured: Boolean(p.featured),
          sections: (Array.isArray(p.sections) ? p.sections : ['all-products']) as ProductSection[],
          dimensions: String(p.dimensions || ''),
          material: String(p.material || ''),
          description: String(p.description || ''),
          image: String(p.image),
        }));

        const projects: Project[] = (projRes.data || []).map((pr) => ({
          id: String(pr.id),
          title: String(pr.title),
          location: String(pr.location),
          category: String(pr.category),
          image: String(pr.image),
          summary: String(pr.summary || ''),
        }));

        const orders = mapOrders(orderRes.data || [], itemRes.data || []);

        const customRequests: CustomRequest[] = (reqRes.data || []).map((r) => ({
          id: String(r.id),
          createdAt: String(r.created_at),
          name: String(r.name),
          phone: String(r.phone),
          email: String(r.email || ''),
          furnitureType: String(r.furniture_type),
          dimensions: String(r.dimensions || ''),
          materialColor: String(r.material_color || ''),
          budget: String(r.budget || ''),
          notes: String(r.notes || ''),
          referenceImage: r.reference_image ? String(r.reference_image) : undefined,
          status: (r.status ? String(r.status) : 'New') as CustomRequest['status'],
        }));

        const subscribers: Subscriber[] = (subRes.data || []).map((s) => ({
          email: String(s.email),
          subscribedAt: String(s.subscribed_at),
        }));

        const accounts: CustomerAccount[] = (accRes.data || []).map((a) => ({
          id: String(a.id),
          name: String(a.name),
          email: String(a.email),
          phone: String(a.phone),
          passwordHash: '',
          passwordSalt: '',
          createdAt: String(a.created_at),
          failedAttempts: Number(a.failed_attempts || 0),
          lockedUntil: a.locked_until ? Number(a.locked_until) : undefined,
        }));

        const recoveryMessages: RecoveryMessage[] = (recRes.data || []).map((m) => ({
          id: String(m.id),
          accountId: String(m.account_id),
          email: String(m.email),
          customerName: String(m.customer_name),
          pin: String(m.pin),
          message: String(m.message),
          createdAt: String(m.created_at),
          used: Boolean(m.used),
        }));

        const fullStore: StoreData = {
          siteConfig: mapSiteConfig(cfgRes.data, banks, gateways),
          categories,
          products,
          projects,
          orders,
          customRequests,
          subscribers,
          accounts,
          recoveryMessages,
        };

        return { status: 200, data: { store: fullStore } };
      }

      if (method === 'PUT' && path === '/api/admin/store') {
        const nextStore = body?.store as StoreData | undefined;
        if (!nextStore || !nextStore.siteConfig) {
          return { status: 400, data: { error: 'Invalid store payload.' } };
        }

        const seedRes = await seedCatalogToSupabase(sb, nextStore, true);
        if (!seedRes.ok) {
          return { status: 503, data: { error: seedRes.error } };
        }

        // Sync deletions cleanly for catalog, payments & operational tables
        await Promise.all([
          syncTableDeletions(
            sb,
            'bank_accounts',
            'id',
            (nextStore.siteConfig.bankAccounts || []).map((b) => b.id)
          ),
          syncTableDeletions(
            sb,
            'payment_gateways',
            'id',
            (nextStore.siteConfig.paymentGateways || []).map((g) => g.id)
          ),
          syncTableDeletions(
            sb,
            'categories',
            'id',
            (nextStore.categories || []).map((c) => c.id)
          ),
          syncTableDeletions(
            sb,
            'products',
            'id',
            (nextStore.products || []).map((p) => p.id)
          ),
          syncTableDeletions(
            sb,
            'projects',
            'id',
            (nextStore.projects || []).map((p) => p.id)
          ),
          syncTableDeletions(
            sb,
            'orders',
            'id',
            (nextStore.orders || []).map((o) => o.id)
          ),
          syncTableDeletions(
            sb,
            'customer_accounts',
            'id',
            (nextStore.accounts || []).map((a) => a.id)
          ),
          syncTableDeletions(
            sb,
            'recovery_messages',
            'id',
            (nextStore.recoveryMessages || []).map((m) => m.id)
          ),
        ]);

        // Sync orders & itemized states
        for (const ord of nextStore.orders || []) {
          await sb.from('orders').upsert({
            id: ord.id,
            account_id: ord.accountId || null,
            customer_name: ord.customerName,
            phone: ord.phone,
            email: ord.email,
            address: ord.address,
            city: ord.city,
            payment_method: ord.paymentMethod,
            payment_account_used: ord.paymentAccountUsed || null,
            payment_status: ord.paymentStatus || 'Awaiting Confirmation',
            notes: ord.notes || '',
            subtotal: ord.subtotal,
            delivery_fee: ord.deliveryFee,
            total: ord.total,
            status: ord.status,
            created_at: ord.createdAt,
          });
          await sb.from('order_items').delete().eq('order_id', ord.id);
          if (ord.items.length) {
            await sb.from('order_items').insert(
              ord.items.map((it) => ({
                order_id: ord.id,
                product_id: it.productId || null,
                name: it.name,
                price: it.price,
                qty: it.qty,
                image: it.image,
                tracking_code: it.trackingCode || null,
                item_state: it.itemState || 'Payment Submitted',
              }))
            );
          }
        }

        // Sync custom request statuses
        for (const req of nextStore.customRequests || []) {
          await sb
            .from('custom_requests')
            .update({ status: req.status })
            .eq('id', req.id);
        }

        // Sync account unlocks (without overwriting hashes)
        for (const acc of nextStore.accounts || []) {
          await sb
            .from('customer_accounts')
            .update({
              failed_attempts: acc.failedAttempts || 0,
              locked_until: acc.lockedUntil || null,
            })
            .eq('id', acc.id);
        }

        // Sync new recovery messages created by admin
        for (const msg of nextStore.recoveryMessages || []) {
          await sb.from('recovery_messages').upsert({
            id: msg.id,
            account_id: msg.accountId,
            email: msg.email,
            customer_name: msg.customerName,
            pin: msg.pin,
            message: msg.message,
            used: msg.used,
            created_at: msg.createdAt,
          });
        }

        return { status: 200, data: { ok: true } };
      }

      if (method === 'POST' && path === '/api/admin/reset') {
        const fresh = deepClone(DEFAULT_DATA);
        const seedRes = await seedCatalogToSupabase(sb, fresh, true);
        if (!seedRes.ok) {
          return { status: 503, data: { error: seedRes.error } };
        }
        await Promise.all([
          syncTableDeletions(
            sb,
            'bank_accounts',
            'id',
            fresh.siteConfig.bankAccounts.map((b) => b.id)
          ),
          syncTableDeletions(
            sb,
            'payment_gateways',
            'id',
            fresh.siteConfig.paymentGateways.map((g) => g.id)
          ),
          syncTableDeletions(
            sb,
            'categories',
            'id',
            fresh.categories.map((c) => c.id)
          ),
          syncTableDeletions(
            sb,
            'products',
            'id',
            fresh.products.map((p) => p.id)
          ),
          syncTableDeletions(
            sb,
            'projects',
            'id',
            fresh.projects.map((p) => p.id)
          ),
        ]);
        return { status: 200, data: { ok: true } };
      }
    }

    return { status: 404, data: { error: 'API route not found.' } };
  } catch (err) {
    console.error('API error:', err);
    return { status: 500, data: { error: 'Unexpected server error.' } };
  }
}
