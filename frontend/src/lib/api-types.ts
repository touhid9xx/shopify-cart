/**
 * API types — mirrors docs/API_REFERENCE.md.
 * Keep in sync with backend Pydantic schemas.
 */

// ───── Common ─────
export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  size: number;
  pages: number;
}

export interface ApiError {
  error: string;
  status: number;
  detail: string;
  path: string;
  extra?: unknown;
}

// ───── Auth ─────
export interface User {
  id: number;
  email: string;
  full_name: string | null;
  is_active: boolean;
  is_admin: boolean;
  created_at: string;
  updated_at: string;
}

export interface RegisterPayload {
  email: string;
  password: string;
  full_name?: string | null;
}

export interface LoginPayload {
  email: string;
  password: string;
}

export interface TokenPair {
  access_token: string;
  refresh_token: string;
  token_type: "bearer";
  expires_in: number;
}

// ───── Category ─────
export interface Category {
  id: number;
  name: string;
  slug: string;
  parent_id: number | null;
  created_at: string;
  updated_at: string;
}

export interface CategoryTreeNode extends Category {
  children: CategoryTreeNode[];
}

export interface CategoryRead {
  id: number;
  name: string;
  slug: string;
}

// ───── Product ─────
export interface Product {
  id: number;
  name: string;
  sku: string;
  description: string | null;
  price: string;
  category_id: number | null;
  category: CategoryRead | null;
  image_url: string | null;
  is_active: boolean;
  /** Best active sale price, when the product is discounted. */
  sale_price?: string | null;
  /** Whole-percent discount matching sale_price. */
  discount_percent?: number | null;
  created_at: string;
  updated_at: string;
}

export interface ProductWithStock extends Product {
  total_quantity: number;
}

export interface ProductCreatePayload {
  name: string;
  sku: string;
  description?: string | null;
  price: string;
  category_id?: number | null;
  image_url?: string | null;
  is_active?: boolean;
}

export type ProductUpdatePayload = Partial<ProductCreatePayload>;

// ───── Admin Upload / Auto-categorize ─────
export interface TopSuggestion {
  category: string;
  confidence: number;
}

export interface ProductCreatedResponse {
  status: "created";
  product_id: number;
  name: string;
  sku: string;
  price: string;
  category_id: number;
  category_slug: string;
  category_name: string;
  image_url: string | null;
  confidence: number | null;
  ml_category: string | null;
  message: string;
}

export interface NeedsReviewResponse {
  status: "needs_review";
  confidence: number;
  threshold: number;
  ml_category: string;
  suggestions: TopSuggestion[];
  message: string;
}

export type AutoCategorizeResponse =
  | ProductCreatedResponse
  | NeedsReviewResponse;

// ───── Inventory ─────
export interface InventoryItem {
  id: number;
  product_id: number;
  location: string;
  quantity: number;
  low_stock_threshold: number;
  created_at: string;
  updated_at: string;
  is_low_stock: boolean;
}

export interface InventoryAdjustPayload {
  delta: number;
  reason?: string | null;
}

// ───── Cart ─────
export interface CartItem {
  id: number;
  product_id: number;
  quantity: number;
  unit_price: string;
  subtotal: string;
  created_at: string;
  updated_at: string;
}

export interface Cart {
  id: number;
  user_id: number;
  items: CartItem[];
  item_count: number;
  total_quantity: number;
  total_amount: string;
  created_at: string;
  updated_at: string;
}

export interface CartItemAddPayload {
  product_id: number;
  quantity: number;
}

export interface CartItemUpdatePayload {
  quantity: number; // 0 = remove
}

// ───── Orders ─────
export type OrderStatus =
  | "pending"
  | "paid"
  | "shipped"
  | "delivered"
  | "confirmed"
  | "rejected"
  | "cancelled";

export interface OrderItem {
  id: number;
  product_id: number | null;
  product_name: string;
  product_sku: string;
  quantity: number;
  unit_price: string;
  subtotal: string;
}

export interface Order {
  id: number;
  user_id: number;
  status: OrderStatus;
  total_amount: string;
  shipping_address: string;
  notes: string | null;
  admin_message: string | null;
  reviewed_by: number | null;
  reviewed_at: string | null;
  items: OrderItem[];
  item_count: number;
  created_at: string;
  updated_at: string;
}

export interface CheckoutPayload {
  shipping_address: string;
  notes?: string | null;
}

export interface OrderCancelPayload {
  reason?: string | null;
}

export interface OrderStatusUpdatePayload {
  status: OrderStatus;
  reason?: string | null;
}

// ───── Payments ─────
export type PaymentStatus =
  | "pending"
  | "processing"
  | "succeeded"
  | "failed"
  | "cancelled"
  | "refunded";

export interface Payment {
  id: number;
  order_id: number;
  user_id: number;
  amount: string;
  currency: string;
  status: PaymentStatus;
  provider: string;
  provider_reference: string | null;
  checkout_url: string | null;
  failure_reason: string | null;
  paid_at: string | null;
  created_at: string;
}

export interface PaymentIntentResponse {
  payment: Payment;
  checkout_url: string;
}

export interface PaymentConfirmPayload {
  card_number: string;
  exp_month: number;
  exp_year: number;
  cvc: string;
  cardholder_name: string;
}

// ───── Analytics ─────
export interface DailySales {
  id: number;
  sales_date: string; // YYYY-MM-DD
  product_id: number;
  quantity: number;
  revenue: string;
  order_count: number;
}

export interface InventoryAlert {
  id: number;
  product_id: number;
  location: string;
  quantity: number;
  threshold: number;
  resolved_at: string | null;
  created_at: string;
}

export interface ReorderSuggestion {
  product_id: number;
  sku: string;
  name: string;
  location: string;
  current_quantity: number;
  low_stock_threshold: number;
  avg_daily_demand: number;
  lookback_days: number;
  lead_time_days: number;
  safety_multiplier: number;
  target_stock: number;
  suggested_reorder_qty: number;
  reason: string;
}

export interface ReorderListResponse {
  items: ReorderSuggestion[];
  total: number;
}

// ───── ML Predict ─────
export interface PredictionItem {
  category: string;
  category_index: number;
  confidence: number;
}

export interface PredictionResponse {
  category: string;
  confidence: number;
  top_k: PredictionItem[];
  model_name: string;
  model_version: string | null;
  model_stage: string | null;
  cached: boolean;
  inference_ms: number;
}

// ───── Health ─────
export interface HealthResponse {
  status: string;
  app: string;
  env: string;
  version: string;
  components?: Record<string, string>;
}

// ───── Cart (with product snapshot) ─────
export interface CartItemProductSnapshot {
  id: number;
  name: string;
  sku: string;
  price: string;
  image_url: string | null;
  is_active: boolean;
}

export interface CartItemWithProduct extends CartItem {
  product: CartItemProductSnapshot;
}

export interface CartWithProducts {
  id: number;
  user_id: number;
  items: CartItemWithProduct[];
  item_count: number;
  total_quantity: number;
  total_amount: string;
  created_at: string;
  updated_at: string;
}

// ───── Product Review ─────
export type ProductReviewStatus = "pending" | "approved" | "rejected";

export interface ProductReadWithReview extends Product {
  review_status: ProductReviewStatus;
  reviewed_by: number | null;
  reviewed_at: string | null;
  review_notes: string | null;
  ml_category_slug: string | null;
  ml_confidence: string | null;
}

export interface ReviewActionResponse {
  id: number;
  review_status: ProductReviewStatus;
  reviewed_by: number | null;
  reviewed_at: string | null;
  review_notes: string | null;
}

export interface ApprovePayload {
  notes?: string | null;
}

export interface RejectPayload {
  reason: string;
}

export interface RecategorizePayload {
  category_id: number;
  notes?: string | null;
}

// ───── Admin Orders ─────
export interface OrderReadAdmin extends Order {
  admin_message: string | null;
  reviewed_by: number | null;
  reviewed_at: string | null;
}

export interface OrderAcceptPayload {
  notes?: string | null;
}

export interface OrderRejectPayload {
  reason: string;
}

export interface ListAdminOrdersParams {
  page?: number;
  size?: number;
  status?: OrderStatus;
}

// ───── Admin Inventory ─────
export interface ProductSnapshot {
  id: number;
  sku: string;
  name: string;
  image_url: string | null;
  price: string;
  is_active: boolean;
  review_status: string;
}

export interface InventoryWithProduct {
  id: number;
  product_id: number;
  location: string;
  quantity: number;
  low_stock_threshold: number;
  is_low_stock: boolean;
  created_at: string;
  updated_at: string;
  product: ProductSnapshot;
}

export interface InventoryStats {
  total_skus: number;
  total_units: number;
  low_stock_count: number;
  out_of_stock_count: number;
  total_inventory_value: string;
}

export interface InventoryAdjustRequest {
  product_id: number;
  location: string;
  delta: number;
  reason?: string | null;
}

export interface ListInventoryParams {
  page?: number;
  size?: number;
  low_stock_only?: boolean;
  out_of_stock_only?: boolean;
  search?: string;
  location?: string;
}

export interface ListReorderSuggestionsParams {
  low_stock_only?: boolean;
  lookback_days?: number;
  limit?: number;
}

// ───── Admin Analytics ─────
export interface DailySalesRead {
  id: number;
  sales_date: string;   // "YYYY-MM-DD"
  product_id: number;
  quantity: number;
  revenue: string;      // Decimal as string
  order_count: number;
}

export interface AnalyticsAlertRead {
  id: number;
  product_id: number;
  location: string;
  quantity: number;
  threshold: number;
  resolved_at: string | null;
  created_at: string;
}

export interface ListDailySalesParams {
  page?: number;
  size?: number;
  day?: string;         // "YYYY-MM-DD"
}

// ───── Time-series analytics (server-computed) ─────
export type AnalyticsGranularity = "day" | "week" | "month";

export interface KpiTotals {
  revenue: string;       // Decimal as string
  orders: number;
  units: number;
  avg_order_value: string;
}

export interface AnalyticsTimeSeriesPoint {
  bucket: string;        // "YYYY-MM-DD" (bucket start)
  label: string;
  revenue: string;
  orders: number;
  units: number;
  avg_order_value: string;
}

// ───── Sales / Discounts ─────
export interface SaleItem {
  id: number;
  product_id: number;
  product_name: string;
  product_sku: string;
  image_url: string | null;
  product_price: string;
  sale_price: string;
  discount_percent: number;
}

export interface Sale {
  id: number;
  name: string;
  description: string | null;
  discount_percent: number;
  starts_at: string | null;
  ends_at: string | null;
  is_active: boolean;
  item_count: number;
  created_at: string;
}

export interface SaleWithItems extends Sale {
  items: SaleItem[];
}

export interface SaleCreatePayload {
  name: string;
  description?: string | null;
  discount_percent?: number;
  starts_at?: string | null;
  ends_at?: string | null;
  is_active?: boolean;
}

export type SaleUpdatePayload = Partial<SaleCreatePayload>;

export interface SaleItemCreatePayload {
  product_id: number;
  sale_price?: string;
  discount_percent?: number;
}

export interface RandomSaleItemsPayload {
  count: number;
  discount_percent?: number | null;
}

export interface FeaturedSaleItem {
  product_id: number;
  name: string;
  sku: string;
  image_url: string | null;
  price: string;
  sale_price: string;
  discount_percent: number;
  sale_name: string;
}

export interface AnalyticsTimeSeriesResponse {
  granularity: AnalyticsGranularity;
  start_date: string;
  end_date: string;
  days: number;
  points: AnalyticsTimeSeriesPoint[];
  totals: KpiTotals;
  previous_totals: KpiTotals;
  change_pct: Record<string, number | null>;
}

export interface TopProduct {
  product_id: number;
  revenue: number;
  quantity: number;
  orders: number;
}


// ───── Admin ML Insights ─────
export interface CategoryCount {
  category_slug: string;
  product_count: number;
  avg_confidence: number;
}

export interface ConfidenceBucket {
  range_label: string;
  range_min: number;
  range_max: number;
  count: number;
}

export interface MLSummary {
  total_products: number;
  products_with_ml: number;
  products_without_ml: number;
  avg_confidence: number;
  high_confidence_count: number;
  medium_confidence_count: number;
  low_confidence_count: number;
  pending_review_count: number;
  approved_count: number;
  rejected_count: number;
  approval_rate: number;
  confidence_buckets: ConfidenceBucket[];
  category_distribution: CategoryCount[];
}

// ───── Demand Forecast ─────
export type ForecastTrend = "increasing" | "stable" | "decreasing";

export interface DemandForecastItem {
  product_id: number;
  sku: string;
  name: string;
  image_url: string | null;
  current_quantity: number;
  low_stock_threshold: number;
  avg_daily_demand: number;
  forecast_7d: number;
  forecast_30d: number;
  days_of_stock: number | null;
  will_stockout_7d: boolean;
  trend: ForecastTrend;
  units_sold_7d: number;
  units_sold_30d: number;
}

export interface PaginatedDemandForecast {
  items: DemandForecastItem[];
  total: number;
  page: number;
  size: number;
  pages: number;
}

export interface ListDemandForecastParams {
  page?: number;
  size?: number;
  lookback_days?: number;
  only_low_stock?: boolean;
}

// ───── Anomalies ─────
export type AnomalyDirection = "spike" | "drop";
export type AnomalySeverity = "high" | "medium" | "low";

export interface AnomalyItem {
  sales_date: string;
  product_id: number;
  sku: string;
  name: string;
  image_url: string | null;
  quantity: number;
  expected_quantity: number;
  rolling_std: number;
  z_score: number;
  direction: AnomalyDirection;
  severity: AnomalySeverity;
}

export interface PaginatedAnomalies {
  items: AnomalyItem[];
  total: number;
  page: number;
  size: number;
  pages: number;
}

export interface ListAnomaliesParams {
  page?: number;
  size?: number;
  lookback_days?: number;
  z_threshold?: number;
}
