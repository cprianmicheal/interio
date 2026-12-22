import type {
  CustomerAccount,
  CustomRequest,
  Order,
  RecoveryMessage,
  StoreData,
} from '../types';

export interface ApiHealthResult {
  ok: boolean;
  configured: boolean;
  storageMode: 'supabase' | 'local';
}

export interface AdminStatusResult {
  configured: boolean;
  hasPasscode: boolean;
  usingEnvPasscode: boolean;
}

async function requestJson<T>(
  url: string,
  options: RequestInit = {},
  bearerToken?: string | null
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };
  if (bearerToken) {
    headers.Authorization = `Bearer ${bearerToken}`;
  }

  const res = await fetch(url, { ...options, headers });
  const text = await res.text();
  let parsed: Record<string, unknown> = {};
  if (text) {
    try {
      parsed = JSON.parse(text) as Record<string, unknown>;
    } catch {
      throw new Error('Unexpected server response.');
    }
  }
  if (!res.ok) {
    const err = new Error(String(parsed.error || `Request failed (${res.status})`)) as Error & {
      status?: number;
      data?: Record<string, unknown>;
    };
    err.status = res.status;
    err.data = parsed;
    throw err;
  }
  return parsed as T;
}

export function fetchApiHealth(): Promise<ApiHealthResult> {
  return requestJson<ApiHealthResult>('/api/health');
}

export function fetchPublicStore(): Promise<{ configured: boolean; store: StoreData | null }> {
  return requestJson<{ configured: boolean; store: StoreData | null }>('/api/store');
}

export function submitRemoteOrder(
  payload: {
    customerName: string;
    phone: string;
    email: string;
    address: string;
    city: string;
    paymentMethod: string;
    paymentAccountUsed?: string;
    notes: string;
    items: Array<{ productId: string; qty: number }>;
  },
  customerToken?: string | null
): Promise<{ order: Order }> {
  return requestJson<{ order: Order }>(
    '/api/orders',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
    customerToken
  );
}

export function trackRemoteOrder(q: string): Promise<{ order: Order | null }> {
  return requestJson<{ order: Order | null }>(`/api/orders/track?q=${encodeURIComponent(q)}`);
}

export function submitRemoteCustomRequest(payload: {
  name: string;
  phone: string;
  email: string;
  furnitureType: string;
  dimensions: string;
  materialColor: string;
  budget: string;
  notes: string;
  referenceImage?: string;
}): Promise<{ request: CustomRequest }> {
  return requestJson<{ request: CustomRequest }>('/api/custom-requests', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function submitRemoteSubscriber(email: string): Promise<{ ok: boolean }> {
  return requestJson<{ ok: boolean }>('/api/subscribers', {
    method: 'POST',
    body: JSON.stringify({ email }),
  });
}

export function remoteCustomerSignUp(payload: {
  name: string;
  email: string;
  phone: string;
  password: string;
}): Promise<{ account: CustomerAccount; token: string; orders: Order[] }> {
  return requestJson('/api/auth/signup', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function remoteCustomerSignIn(payload: {
  identifier: string;
  password: string;
}): Promise<{ account: CustomerAccount; token: string; orders: Order[] }> {
  return requestJson('/api/auth/signin', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function fetchRemoteCustomerOrders(customerToken: string): Promise<{ orders: Order[] }> {
  return requestJson('/api/auth/orders', {}, customerToken);
}

export function remoteRequestForgotPin(
  email: string
): Promise<{ recoveryMessage: RecoveryMessage }> {
  return requestJson('/api/auth/forgot/request', {
    method: 'POST',
    body: JSON.stringify({ email }),
  });
}

export function remoteResetForgotPassword(payload: {
  email: string;
  pin: string;
  newPassword: string;
}): Promise<{ ok: boolean }> {
  return requestJson('/api/auth/forgot/reset', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function fetchAdminStatus(): Promise<AdminStatusResult> {
  return requestJson('/api/admin/status');
}

export function claimAdminPasscode(password: string): Promise<{ token: string }> {
  return requestJson('/api/admin/claim', {
    method: 'POST',
    body: JSON.stringify({ password }),
  });
}

export function loginAdminPasscode(password: string): Promise<{ token: string }> {
  return requestJson('/api/admin/login', {
    method: 'POST',
    body: JSON.stringify({ password }),
  });
}

export function fetchAdminStore(adminToken: string): Promise<{ store: StoreData }> {
  return requestJson('/api/admin/store', {}, adminToken);
}

export function saveAdminStore(store: StoreData, adminToken: string): Promise<{ ok: boolean }> {
  return requestJson(
    '/api/admin/store',
    {
      method: 'PUT',
      body: JSON.stringify({ store }),
    },
    adminToken
  );
}

export function uploadAdminImage(
  payload: {
    dataUrl: string;
    fileName?: string;
    folder?: 'products' | 'categories' | 'projects';
  },
  adminToken: string
): Promise<{ url: string; storage: 'supabase' }> {
  return requestJson(
    '/api/admin/upload-image',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
    adminToken
  );
}

export function resetAdminStoreRemote(adminToken: string): Promise<{ ok: boolean }> {
  return requestJson('/api/admin/reset', { method: 'POST' }, adminToken);
}
