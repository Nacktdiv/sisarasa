export type UserRole = 'buyer' | 'merchant' | 'admin' | 'driver';

export type HalalStatus = 'verified_mui' | 'self_declare' | 'non_halal';

export type EdibilityStatus = 'edible' | 'inedible_compost_feed';

export type FulfillmentType = 'pickup' | 'delivery';

export type DeliveryStatus =
  | 'waiting_driver'
  | 'assigned'
  | 'picking_up'
  | 'on_the_way'
  | 'delivered';

export type FoodConditionStatus = 'good' | 'fragile' | 'leaking_risk';

export type PaymentStatus = 'unpaid' | 'paid' | 'failed' | 'expired';

export type OrderStatus = 'pending' | 'paid' | 'picked_up' | 'refunded';

export type OrderLifecycleStatus =
  | 'belum_dibayar'
  | 'mencari_driver'
  | 'diproses'
  | 'diambil'
  | 'diantar'
  | 'diterima'
  | 'kadaluarsa'
  | 'direfund';

export type PaymentHelpAction = 'sync_status' | 'retry_snap' | 'sandbox_confirm';

export type ClaimStatus = 'none' | 'pending' | 'approved' | 'rejected';

export type ProfileIconKey =
  | 'person'
  | 'leaf'
  | 'cafe'
  | 'restaurant'
  | 'bag-handle'
  | 'bicycle';

export interface User {
  id: number;
  name: string;
  phone: string | null;
  email: string | null;
  role: UserRole;
  avatar_icon?: ProfileIconKey | string;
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
  halal_cert_document_url?: string | null;
  pickup_start_time: string;
  pickup_end_time: string;
  reputation_score: number;
  rating_count?: number;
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
  sold_count?: number;
  packed_at: string | null;
  best_before: string | null;
  order_start_time?: string | null;
  order_end_time?: string | null;
  order_days?: number[];
  has_order_schedule?: boolean;
  is_order_open_now?: boolean;
  order_schedule_label?: string | null;
  produced_at?: string | null;
  storage_condition?: string | null;
  storage_condition_label?: string | null;
  storage_detail?: string | null;
  rating_avg?: number | null;
  rating_count?: number;
}

export interface OrderDriverInfo {
  id: number;
  name: string;
  phone: string | null;
}

export interface Order {
  id: number;
  user_id: number;
  box_id: number;
  box?: SurpriseBox;
  qr_token: string;
  fulfillment_type: FulfillmentType;
  payment_status: PaymentStatus;
  order_status: OrderStatus;
  delivery_status: DeliveryStatus | null;
  lifecycle_status?: OrderLifecycleStatus;
  payment_url?: string | null;
  payment_attempts?: number;
  sandbox_payment_enabled?: boolean;
  driver_id: number | null;
  driver?: OrderDriverInfo | null;
  buyer?: OrderDriverInfo | null;
  delivery_address: string | null;
  delivery_latitude: number | null;
  delivery_longitude: number | null;
  delivery_fee: number;
  delivery_notes: string | null;
  food_condition_status: FoodConditionStatus | null;
  food_condition_note: string | null;
  driver_latitude: number | null;
  driver_longitude: number | null;
  driver_location_updated_at: string | null;
  total_paid: number;
  coupon_id: number | null;
  locked_until: string | null;
  picked_up_at: string | null;
  quality_claim?: QualityClaim | null;
  created_at: string | null;
}

export interface DeliveryQuoteResponse {
  data: {
    distance_km: number;
    delivery_fee: number;
  };
}

export interface OrderTrackingData {
  order_id: number;
  qr_token: string;
  fulfillment_type: FulfillmentType;
  payment_status?: PaymentStatus;
  order_status: OrderStatus;
  delivery_status: DeliveryStatus | null;
  lifecycle_status?: OrderLifecycleStatus;
  payment_url?: string | null;
  sandbox_payment_enabled?: boolean;
  food_condition_status: FoodConditionStatus | null;
  food_condition_note: string | null;
  delivery_address: string | null;
  delivery_fee: number;
  merchant: {
    id: number;
    store_name: string;
    address: string | null;
    latitude: number;
    longitude: number;
  } | null;
  destination: {
    latitude: number | null;
    longitude: number | null;
    address: string | null;
  };
  driver: {
    id: number;
    name: string;
    phone: string | null;
    latitude: number | null;
    longitude: number | null;
    location_updated_at: string | null;
  } | null;
  picked_up_at: string | null;
}

export interface OrderTrackingResponse {
  data: OrderTrackingData;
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
  matches_seller_claim?: boolean | null;
  consistency_verdict?: 'sesuai_klaim' | 'tidak_sesuai_klaim' | 'perlu_tinjauan' | string;
  condition?: 'spoiled' | 'damaged' | 'acceptable' | 'unclear' | string;
  recommendation?: 'approve_refund' | 'manual_review' | 'reject' | string;
  confidence?: number;
  summary?: string;
}

export interface QualityClaim {
  id: number;
  order_id: number;
  rating?: number | null;
  buyer_notes?: string | null;
  refund_requested?: boolean;
  photo_url: string;
  latitude: number | null;
  longitude: number | null;
  ai_verdict_json: AiVerdictSummary | null;
  claim_status: ClaimStatus;
  resolved_by?: number | null;
  resolved_at?: string | null;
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

export type FeedbackCategory = 'bug' | 'complaint' | 'suggestion' | 'fraud_report' | 'other';
export type FeedbackStatus = 'open' | 'in_review' | 'resolved' | 'dismissed';

export interface FeedbackReport {
  id: number;
  reporter_role: UserRole;
  category: FeedbackCategory;
  subject: string;
  message: string;
  order_id: number | null;
  status: FeedbackStatus;
  admin_note: string | null;
  resolved_at: string | null;
  created_at: string | null;
}

export interface SubmitFeedbackPayload {
  category: FeedbackCategory;
  subject: string;
  message: string;
  order_id?: number;
}
