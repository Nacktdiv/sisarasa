import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

import type {
  AuthResponse,
  BookmarkToggleResponse,
  CreateOrderResponse,
  DeliveryQuoteResponse,
  DeliveryStatus,
  FoodConditionStatus,
  FulfillmentType,
  HealthResponse,
  MerchantDetailResponse,
  NearbyBoxesParams,
  NearbyBoxesResponse,
  Order,
  OrderDetailResponse,
  OrdersListResponse,
  OrderTrackingResponse,
  QualityClaim,
  QualityClaimResponse,
  User,
} from '@/types/sisarasa';

const TOKEN_KEY = 'sisarasa_auth_token';

export const API_BASE_URL =
  process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:8000/api/v1';

export function resolveApiMediaUrl(pathOrUrl: string | null | undefined): string | null {
  if (!pathOrUrl) {
    return null;
  }
  if (pathOrUrl.startsWith('https://') || pathOrUrl.startsWith('http://')) {
    return pathOrUrl;
  }
  if (pathOrUrl.startsWith('/')) {
    const origin = API_BASE_URL.replace(/\/api\/v1\/?$/, '');
    return `${origin}${pathOrUrl}`;
  }
  return null;
}

const REQUEST_TIMEOUT_MS = 12000;
const GET_RETRY_DELAYS_MS = [450, 1000] as const;

type ReachabilityListener = (isOffline: boolean) => void;
const reachabilityListeners = new Set<ReachabilityListener>();
let backendUnreachable = false;

function notifyReachability(nextOffline: boolean): void {
  if (backendUnreachable === nextOffline) {
    return;
  }
  backendUnreachable = nextOffline;
  for (const listener of reachabilityListeners) {
    listener(nextOffline);
  }
}

export function getIsBackendUnreachable(): boolean {
  return backendUnreachable;
}

export function subscribeNetworkReachability(listener: ReachabilityListener): () => void {
  reachabilityListeners.add(listener);
  return () => {
    reachabilityListeners.delete(listener);
  };
}

export class ApiError extends Error {
  status: number;
  payload: unknown;
  isNetworkError: boolean;

  constructor(
    message: string,
    status: number,
    payload: unknown = null,
    isNetworkError = false,
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.payload = payload;
    this.isNetworkError = isNetworkError;
  }
}

export function extractApiErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof ApiError) {
    if (typeof error.payload === 'object' && error.payload !== null && 'errors' in error.payload) {
      const errors = (error.payload as { errors?: Record<string, string[]> }).errors;
      if (errors) {
        const firstKey = Object.keys(errors)[0];
        const firstMsg = firstKey ? errors[firstKey]?.[0] : undefined;
        if (firstMsg) {
          return firstMsg;
        }
      }
    }
    return error.message || fallback;
  }
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return fallback;
}

export async function getAuthToken(): Promise<string | null> {
  if (Platform.OS === 'web') {
    return typeof window !== 'undefined'
      ? window.localStorage.getItem(TOKEN_KEY)
      : null;
  }
  return SecureStore.getItemAsync(TOKEN_KEY);
}

export async function setAuthToken(token: string): Promise<void> {
  if (Platform.OS === 'web') {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(TOKEN_KEY, token);
    }
    return;
  }
  await SecureStore.setItemAsync(TOKEN_KEY, token);
}

export async function clearAuthToken(): Promise<void> {
  if (Platform.OS === 'web') {
    if (typeof window !== 'undefined') {
      window.localStorage.removeItem(TOKEN_KEY);
    }
    return;
  }
  await SecureStore.deleteItemAsync(TOKEN_KEY);
}

interface RequestOptions extends Omit<RequestInit, 'headers'> {
  headers?: Record<string, string>;
  authenticated?: boolean;
}

interface ExecuteOptions {
  authenticated: boolean;
  fallbackErrorMessage: string;
  retryable?: boolean;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isBrowserNavigatorOffline(): boolean {
  return typeof navigator !== 'undefined' && navigator.onLine === false;
}

async function fetchWithTimeout(url: string, init: RequestInit): Promise<Response> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    return await fetch(url, {
      ...init,
      signal: init.signal ?? controller.signal,
    });
  } finally {
    clearTimeout(timeoutId);
  }
}

async function executeFetchJson<T>(
  path: string,
  init: RequestInit,
  options: ExecuteOptions,
): Promise<T> {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const url = `${API_BASE_URL}${normalizedPath}`;
  const method = (init.method ?? 'GET').toUpperCase();
  const shouldRetry = options.retryable ?? method === 'GET';
  const maxAttempts = shouldRetry ? GET_RETRY_DELAYS_MS.length + 1 : 1;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    try {
      const response = await fetchWithTimeout(url, init);

      if (response.status >= 502 && response.status <= 504 && attempt < maxAttempts - 1) {
        await sleep(GET_RETRY_DELAYS_MS[attempt]);
        continue;
      }

      // Any HTTP response means network transport reached the backend.
      notifyReachability(false);

      const text = await response.text();
      let data: unknown = null;
      if (text) {
        try {
          data = JSON.parse(text);
        } catch {
          data = text;
        }
      }

      if (!response.ok) {
        if (response.status === 401 && options.authenticated) {
          await clearAuthToken();
        }

        const message =
          typeof data === 'object' && data !== null && 'message' in data
            ? String((data as { message: unknown }).message)
            : `${options.fallbackErrorMessage} (${response.status})`;
        throw new ApiError(message, response.status, data, false);
      }

      return data as T;
    } catch (error) {
      if (error instanceof ApiError && !error.isNetworkError) {
        throw error;
      }

      const canRetry = attempt < maxAttempts - 1 && !isBrowserNavigatorOffline();
      if (canRetry) {
        await sleep(GET_RETRY_DELAYS_MS[attempt]);
        continue;
      }

      notifyReachability(true);

      if (error instanceof ApiError) {
        throw error;
      }

      const isTimeout = error instanceof Error && error.name === 'AbortError';
      const detail = isTimeout
        ? 'Koneksi ke server melebihi batas waktu. Periksa jaringan Anda lalu coba lagi.'
        : 'Tidak dapat terhubung ke server SisaRasa. Periksa koneksi internet atau status backend Anda.';
      throw new ApiError(detail, 0, null, true);
    }
  }

  throw new ApiError('Permintaan gagal diproses.', 0, null, true);
}

export async function apiRequest<T>(
  path: string,
  options: RequestOptions = {},
): Promise<T> {
  const { headers = {}, authenticated = true, ...rest } = options;

  const requestHeaders: Record<string, string> = {
    Accept: 'application/json',
    'Content-Type': 'application/json',
    ...headers,
  };

  if (authenticated) {
    const token = await getAuthToken();
    if (token) {
      requestHeaders.Authorization = `Bearer ${token}`;
    }
  }

  return executeFetchJson<T>(path, { ...rest, headers: requestHeaders }, {
    authenticated,
    fallbackErrorMessage: 'Permintaan gagal dengan status',
  });
}

export async function pingBackendHealth(): Promise<boolean> {
  try {
    await executeFetchJson<HealthResponse>(
      '/health',
      {
        method: 'GET',
        headers: { Accept: 'application/json' },
      },
      {
        authenticated: false,
        fallbackErrorMessage: 'Health check gagal',
        retryable: false,
      },
    );
    return true;
  } catch {
    return false;
  }
}

export function fetchApiHealth(): Promise<HealthResponse> {
  return apiRequest<HealthResponse>('/health', { authenticated: false });
}

export async function loginBuyer(email: string, password: string): Promise<User> {
  const response = await apiRequest<AuthResponse>('/auth/login', {
    method: 'POST',
    authenticated: false,
    body: JSON.stringify({
      email,
      password,
      device_name: Platform.OS,
    }),
  });
  await setAuthToken(response.data.token);
  return response.data.user;
}

export interface RegisterPayload {
  name: string;
  email: string;
  phone?: string;
  password: string;
  password_confirmation: string;
}

export async function registerBuyer(payload: RegisterPayload): Promise<User> {
  const response = await apiRequest<AuthResponse>('/auth/register', {
    method: 'POST',
    authenticated: false,
    body: JSON.stringify({
      ...payload,
      device_name: Platform.OS,
    }),
  });
  await setAuthToken(response.data.token);
  return response.data.user;
}

export async function logoutBuyer(): Promise<void> {
  try {
    await apiRequest<{ message: string }>('/auth/logout', { method: 'POST' });
  } finally {
    await clearAuthToken();
  }
}

export async function fetchCurrentUser(): Promise<User> {
  const response = await apiRequest<{ data: User }>('/user');
  return response.data;
}

export function fetchNearbyBoxes(params: NearbyBoxesParams): Promise<NearbyBoxesResponse> {
  const query = new URLSearchParams({
    lat: String(params.lat),
    lng: String(params.lng),
  });
  if (params.radius !== undefined) {
    query.set('radius', String(params.radius));
  }
  if (params.halal_status) {
    query.set('halal_status', params.halal_status);
  }
  if (params.edibility_status) {
    query.set('edibility_status', params.edibility_status);
  }
  if (params.q && params.q.trim() !== '') {
    query.set('q', params.q.trim());
  }

  return apiRequest<NearbyBoxesResponse>(`/boxes/nearby?${query.toString()}`);
}

export function fetchMerchantDetail(
  merchantId: number,
  coords?: { lat: number; lng: number },
): Promise<MerchantDetailResponse> {
  const suffix = coords
    ? `?lat=${encodeURIComponent(String(coords.lat))}&lng=${encodeURIComponent(String(coords.lng))}`
    : '';
  return apiRequest<MerchantDetailResponse>(`/merchants/${merchantId}${suffix}`);
}

export function toggleMerchantBookmark(merchantId: number): Promise<BookmarkToggleResponse> {
  return apiRequest<BookmarkToggleResponse>(`/merchants/${merchantId}/bookmark`, {
    method: 'POST',
  });
}

export interface CreateOrderOptions {
  couponCode?: string;
  fulfillmentType?: FulfillmentType;
  deliveryAddress?: string;
  deliveryLatitude?: number;
  deliveryLongitude?: number;
  deliveryNotes?: string;
}

export function fetchDeliveryQuote(
  boxId: number,
  lat: number,
  lng: number,
): Promise<DeliveryQuoteResponse> {
  return apiRequest<DeliveryQuoteResponse>(
    `/boxes/${boxId}/delivery-quote?lat=${encodeURIComponent(String(lat))}&lng=${encodeURIComponent(String(lng))}`,
    { authenticated: false },
  );
}

export function createOrder(
  boxId: number,
  options: string | CreateOrderOptions = {},
): Promise<CreateOrderResponse> {
  const normalized: CreateOrderOptions =
    typeof options === 'string' ? { couponCode: options } : options;

  const payload: Record<string, unknown> = {
    box_id: boxId,
    fulfillment_type: normalized.fulfillmentType ?? 'pickup',
  };
  if (normalized.couponCode && normalized.couponCode.trim() !== '') {
    payload.coupon_code = normalized.couponCode.trim();
  }
  if (payload.fulfillment_type === 'delivery') {
    payload.delivery_address = normalized.deliveryAddress?.trim() ?? '';
    payload.delivery_latitude = normalized.deliveryLatitude;
    payload.delivery_longitude = normalized.deliveryLongitude;
    if (normalized.deliveryNotes && normalized.deliveryNotes.trim() !== '') {
      payload.delivery_notes = normalized.deliveryNotes.trim();
    }
  }

  return apiRequest<CreateOrderResponse>('/orders', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function fetchOrders(): Promise<OrdersListResponse> {
  return apiRequest<OrdersListResponse>('/orders');
}

export function fetchOrderDetail(orderId: number): Promise<OrderDetailResponse> {
  return apiRequest<OrderDetailResponse>(`/orders/${orderId}`);
}

export function fetchOrderTracking(orderId: number): Promise<OrderTrackingResponse> {
  return apiRequest<OrderTrackingResponse>(`/orders/${orderId}/tracking`);
}

export function fetchDriverAvailableOrders(): Promise<OrdersListResponse> {
  return apiRequest<OrdersListResponse>('/driver/orders/available');
}

export function fetchDriverActiveOrders(): Promise<OrdersListResponse> {
  return apiRequest<OrdersListResponse>('/driver/orders/active');
}

export async function driverAcceptOrder(
  orderId: number,
  coords?: { lat: number; lng: number },
): Promise<Order> {
  const response = await apiRequest<{ data: Order }>(`/driver/orders/${orderId}/accept`, {
    method: 'POST',
    body: JSON.stringify(
      coords ? { latitude: coords.lat, longitude: coords.lng } : {},
    ),
  });
  return response.data;
}

export async function driverUpdateLocation(
  orderId: number,
  lat: number,
  lng: number,
): Promise<Order> {
  const response = await apiRequest<{ data: Order }>(`/driver/orders/${orderId}/location`, {
    method: 'PATCH',
    body: JSON.stringify({ latitude: lat, longitude: lng }),
  });
  return response.data;
}

export async function driverUpdateStatus(
  orderId: number,
  payload: {
    delivery_status?: Extract<DeliveryStatus, 'picking_up' | 'on_the_way' | 'delivered'>;
    food_condition_status?: FoodConditionStatus;
    food_condition_note?: string;
    latitude?: number;
    longitude?: number;
  },
): Promise<Order> {
  const response = await apiRequest<{ data: Order }>(`/driver/orders/${orderId}/status`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
  return response.data;
}

export interface SubmitQualityClaimPayload {
  photoUri: string;
  latitude?: number | null;
  longitude?: number | null;
  notes?: string;
}

export async function submitQualityClaim(
  orderId: number,
  payload: SubmitQualityClaimPayload,
): Promise<QualityClaim> {
  const formData = new FormData();

  if (
    Platform.OS === 'web' ||
    payload.photoUri.startsWith('data:') ||
    payload.photoUri.startsWith('blob:')
  ) {
    const fileResponse = await fetch(payload.photoUri);
    const blob = await fileResponse.blob();
    formData.append('photo', blob, 'claim.jpg');
  } else {
    formData.append('photo', {
      uri: payload.photoUri,
      name: 'claim.jpg',
      type: 'image/jpeg',
    } as unknown as Blob);
  }

  if (typeof payload.latitude === 'number' && Number.isFinite(payload.latitude)) {
    formData.append('latitude', String(payload.latitude));
  }
  if (typeof payload.longitude === 'number' && Number.isFinite(payload.longitude)) {
    formData.append('longitude', String(payload.longitude));
  }
  if (payload.notes && payload.notes.trim() !== '') {
    formData.append('notes', payload.notes.trim());
  }

  const headers: Record<string, string> = {
    Accept: 'application/json',
  };
  const token = await getAuthToken();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  // Omit Content-Type so React Native / browser sets the multipart boundary automatically.
  const response = await executeFetchJson<QualityClaimResponse>(
    `/orders/${orderId}/claims`,
    {
      method: 'POST',
      headers,
      body: formData,
    },
    {
      authenticated: true,
      fallbackErrorMessage: 'Pengajuan klaim gagal dengan status',
      retryable: false,
    },
  );

  return response.data;
}
