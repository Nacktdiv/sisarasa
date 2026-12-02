export type UserRole = 'buyer' | 'merchant' | 'admin';

export type HalalStatus = 'verified_mui' | 'self_declare' | 'non_halal';

export type EdibilityStatus = 'edible' | 'inedible_compost_feed';

export type PaymentStatus = 'unpaid' | 'paid' | 'failed' | 'expired';

export type OrderStatus = 'pending' | 'paid' | 'picked_up' | 'refunded';

export type ClaimStatus = 'pending' | 'approved' | 'rejected';

export interface User {
  id: number;
  name: string;
  phone: string | null;
  email: string | null;
  role: UserRole;
  points_balance: number;
  total_co2_saved: number;
  total_money_saved: number;
}

export interface Merchant {
  id: number;
  user_id: number;
  store_name: string;
  address: string | null;
  latitude: number;
  longitude: number;
  distance_km?: number;
  halal_status: HalalStatus;
  halal_cert_number: string | null;
  pickup_start_time: string;
  pickup_end_time: string;
  reputation_score: number;
  is_bookmarked?: boolean;
}

export interface SurpriseBox {
  id: number;
  merchant_id: number;
  merchant?: Merchant;
  title: string;
  description: string | null;
  sample_photo_url: string | null;
  edibility_status: EdibilityStatus;
  quality_score: number | null;
  ai_price_min: number | null;
  ai_price_max: number | null;
  ai_summary: string | null;
  original_price: number;
  discount_price: number;
  stock_available: number;
  packed_at: string | null;
  best_before: string | null;
}

export interface Order {
  id: number;
  user_id: number;
  box_id: number;
  box?: SurpriseBox;
  qr_token: string;
  payment_status: PaymentStatus;
  order_status: OrderStatus;
  total_paid: number;
  coupon_id: number | null;
  locked_until: string | null;
  picked_up_at: string | null;
  quality_claim?: QualityClaim | null;
  created_at: string | null;
}

export interface CheckoutPaymentInfo {
  mode: 'auto_paid' | 'snap';
  redirect_url: string | null;
  snap_token: string | null;
}

export interface CreateOrderResponse {
  data: {
    order: Order;
    payment: CheckoutPaymentInfo;
  };
}

export interface OrdersListResponse {
  data: Order[];
}

export interface OrderDetailResponse {
  data: Order;
}

export interface AiVerdictSummary {
  status?: string;
  source?: string;
  model?: string;
  condition?: 'spoiled' | 'damaged' | 'acceptable' | 'unclear' | string;
  recommendation?: 'approve_refund' | 'manual_review' | 'reject' | string;
  confidence?: number;
  summary?: string;
}

export interface QualityClaim {
  id: number;
  order_id: number;
  photo_url: string;
  latitude: number | null;
  longitude: number | null;
  ai_verdict_json: AiVerdictSummary | null;
  claim_status: ClaimStatus;
  created_at: string | null;
}

export interface QualityClaimResponse {
  data: QualityClaim;
}

export interface HealthResponse {
  status: string;
  service: string;
  timestamp: string;
  database?: string;
}

export interface AuthResponse {
  data: {
    user: User;
    token: string;
  };
}

export interface NearbyBoxesParams {
  lat: number;
  lng: number;
  radius?: number;
  halal_status?: HalalStatus;
  edibility_status?: EdibilityStatus;
  q?: string;
}

export interface NearbyBoxesResponse {
  data: SurpriseBox[];
  meta: {
    radius_km: number;
    count: number;
  };
}

export interface MerchantDetailResponse {
  data: {
    merchant: Merchant;
    boxes: SurpriseBox[];
  };
}

export interface BookmarkToggleResponse {
  data: {
    merchant_id: number;
    is_bookmarked: boolean;
  };
}
