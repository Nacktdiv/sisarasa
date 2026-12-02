export type HalalStatus = 'verified_mui' | 'self_declare' | 'non_halal';

export type OrderStatus = 'pending' | 'paid' | 'picked_up' | 'refunded';

export type PaymentStatus = 'unpaid' | 'paid' | 'failed' | 'expired';

export type ClaimStatus = 'pending' | 'approved' | 'rejected';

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
    payment_status: PaymentStatus;
    order_status: OrderStatus;
    total_paid: number;
    picked_up_at: string | null;
    created_at: string | null;
    buyer_name: string;
    box_title: string;
}

export interface StockBoxRow {
    id: number;
    merchant_id: number;
    merchant_name: string;
    pickup_window: string | null;
    title: string;
    description: string | null;
    original_price: number;
    discount_price: number;
    stock_available: number;
    packed_at: string | null;
    best_before: string | null;
    is_active: boolean;
}

export interface MerchantRow {
    id: number;
    store_name: string;
    address: string | null;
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
    buyer_name: string;
    store_name: string;
    box_title: string;
    photo_url: string;
    ai_verdict_json: Record<string, unknown> | null;
    claim_status: ClaimStatus;
    created_at: string | null;
}
