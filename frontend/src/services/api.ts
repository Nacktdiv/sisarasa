import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

import type {
  AuthResponse,
  BookmarkToggleResponse,
  CreateOrderResponse,
  HealthResponse,
  MerchantDetailResponse,
  NearbyBoxesParams,
  NearbyBoxesResponse,
  OrderDetailResponse,
  OrdersListResponse,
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

export class ApiError extends Error {
  status: number;
  payload: unknown;

  constructor(message: string, status: number, payload: unknown = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.payload = payload;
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

async function executeFetchJson<T>(
  path: string,
  init: RequestInit,
  authenticated: boolean,
  fallbackErrorMessage: string,
): Promise<T> {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const response = await fetch(`${API_BASE_URL}${normalizedPath}`, init);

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
    if (response.status === 401 && authenticated) {
      await clearAuthToken();
    }

    const message =
      typeof data === 'object' && data !== null && 'message' in data
        ? String((data as { message: unknown }).message)
        : `${fallbackErrorMessage} (${response.status})`;
    throw new ApiError(message, response.status, data);
  }

  return data as T;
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

  return executeFetchJson<T>(
    path,
    { ...rest, headers: requestHeaders },
    authenticated,
    'Permintaan gagal dengan status',
  );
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

export function createOrder(
  boxId: number,
  couponCode?: string,
): Promise<CreateOrderResponse> {
  const payload: { box_id: number; coupon_code?: string } = { box_id: boxId };
  if (couponCode && couponCode.trim() !== '') {
    payload.coupon_code = couponCode.trim();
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
    true,
    'Pengajuan klaim gagal dengan status',
  );

  return response.data;
}
