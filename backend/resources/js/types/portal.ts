export type HalalStatus = 'verified_mui' | 'self_declare' | 'non_halal';

export type EdibilityStatus = 'edible' | 'inedible_compost_feed';

export type OrderStatus = 'pending' | 'paid' | 'picked_up' | 'refunded';

export type PaymentStatus = 'unpaid' | 'paid' | 'failed' | 'expired';

export type ClaimStatus = 'none' | 'pending' | 'approved' | 'rejected';

export interface FlashMessages {
    success?: string | null;
    error?: string | null;
}

export interface PortalUser {
    id: number;
    name: string;
    email: string | null;
    role: 'buyer' | 'merchant' | 'admin';
}

export interface SharedPortalProps {
    appEnv: string;
    auth?: {
        user: PortalUser | null;
    };
    flash?: FlashMessages;
    [key: string]: unknown;
}

export interface DashboardBoxSummary {
    id: number;
    title: string;
    original_price: number;
    discount_price: number;
    stock_available: number;
    is_active: boolean;
    best_before: string | null;
}

export interface DashboardMerchantSummary {
    id: number;
    store_name: string;
    address: string | null;
    latitude?: number;
    longitude?: number;
    halal_status: HalalStatus;
    halal_cert_number: string | null;
    pickup_start_time: string;
    pickup_end_time: string;
    is_active: boolean;
    boxes: DashboardBoxSummary[];
}

export interface RecentOrderRow {
    id: number;
    qr_token: string;
    fulfillment_type?: 'pickup' | 'delivery';
    delivery_status?: string | null;
    payment_status: PaymentStatus;
    order_status: OrderStatus;
    total_paid: number;
    picked_up_at: string | null;
    created_at: string | null;
    buyer_name: string;
    box_title: string;
}

export interface RevenueChartPoint {
    date: string;
    day_label: string;
    short_date: string;
    revenue: number;
    orders_count: number;
}

export interface TopProductRow {
    id: number;
    title: string;
    sold_count: number;
    revenue: number;
    discount_price: number;
    stock_available: number;
    is_active: boolean;
}

export interface StockBoxRow {
    id: number;
    merchant_id: number;
    merchant_name: string;
    pickup_window: string | null;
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
    is_active: boolean;
}

export interface SampleAnalysisResult {
    sample_photo_url: string;
    quality_score: number;
    edibility_status: EdibilityStatus;
    suggested_price_min: number;
    suggested_price_max: number;
    produced_at?: string | null;
    storage_condition?: string | null;
    storage_detail?: string | null;
    ai_analysis: {
        status?: string;
        source?: string;
        model?: string;
        summary?: string;
    };
}

export interface MerchantRow {
    id: number;
    store_name: string;
    address: string | null;
    latitude?: number;
    longitude?: number;
    halal_status: HalalStatus;
    halal_cert_number: string | null;
    halal_cert_document_url: string | null;
    whatsapp_number: string | null;
    pickup_start_time: string;
    pickup_end_time: string;
    reputation_score: number;
    is_active: boolean;
    surprise_boxes_count: number;
    owner_name: string;
    owner_email: string | null;
}

export interface QualityClaimRow {
    id: number;
    order_id: number;
    qr_token: string;
    rating?: number | null;
    buyer_notes?: string | null;
    refund_requested?: boolean;
    edibility_status?: string | null;
    order_status?: string | null;
    buyer_name: string;
    store_name: string;
    box_title: string;
    photo_url: string;
    ai_verdict_json: Record<string, unknown> | null;
    claim_status: ClaimStatus;
    created_at: string | null;
}

export type FeedbackCategory = 'bug' | 'complaint' | 'suggestion' | 'fraud_report' | 'other';
export type FeedbackStatus = 'open' | 'in_review' | 'resolved' | 'dismissed';

export interface FeedbackReportRow {
    id: number;
    reporter_name?: string;
    reporter_email?: string | null;
    reporter_phone?: string | null;
    reporter_role: 'buyer' | 'driver' | 'merchant';
    category: FeedbackCategory;
    subject: string;
    message: string;
    order_id?: number | null;
    order_qr_token?: string | null;
    status: FeedbackStatus;
    admin_note: string | null;
    resolved_at: string | null;
    created_at: string | null;
}

export interface InteractionRow {
    id: number;
    qr_token: string;
    buyer_name: string;
    driver_name: string | null;
    store_name: string;
    box_title: string;
    fulfillment_type: 'pickup' | 'delivery';
    lifecycle_status: string;
    total_paid: number;
    created_at: string | null;
}

export interface RegisteredAccountRow {
    id: number;
    name: string;
    email: string | null;
    phone: string | null;
    role: 'buyer' | 'driver' | 'merchant';
    created_at: string | null;
}

export interface RegisteredAccountsSummary {
    buyers_count: number;
    drivers_count: number;
    merchants_count: number;
    accounts: RegisteredAccountRow[];
}
