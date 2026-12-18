// User & Authentication Types

// Matches /api/accounts/register/customer/ → UserRegisterRequest schema
export interface UserRegister {
  username: string;
  email: string;
  password: string;
  first_name?: string;
  middle_name?: string;
  last_name?: string;
  phone_country_code?: string;
  phone?: string;
  profile_pic?: File;
  /** Signup box "Send me deals and updates". Unticked by default. */
  marketing_opt_in?: boolean;
}

// Matches /api/accounts/register/vendor/ → VendorRegisterRequest schema
// Required: email, password, first_name, last_name, phone, business_name, business_category
export interface VendorRegister {
  email: string;
  password: string;
  first_name: string;
  last_name: string;
  middle_name?: string;
  phone_country_code?: string;  // default: '234' per spec
  phone: string;
  business_name: string;
  /** Display name buyers see (defaults to business_name). */
  shop_name?: string;
  business_category: BusinessCategory;
  cac_registration?: string;    // writeOnly — sent only on registration
  tin?: string;                 // writeOnly
  business_address?: string;    // writeOnly — optional per spec
  logo?: File;                  // binary — sent as multipart when present
  marketing_opt_in?: boolean;   // signup box, unticked by default
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface ForgotPasswordRequest {
  email: string;
}

export interface ResetPasswordRequest {
  email: string;
  reset_token: string;
  password: string;
}

export interface UpdateProfileRequest {
  first_name?: string;
  last_name?: string;
  phone?: string;
  username?: string;
}

export interface LoginResponse {
  access: string;
  refresh: string;
  user: UserProfile;
}

export interface UserProfile {
  id: string;
  username: string;
  email: string;
  first_name?: string;
  last_name?: string;
  phone: string;
  is_customer?: boolean;
  is_admin?: boolean;
  is_vendor?: boolean;
}

export interface VendorProfile {
  business_name: string;
  /** Display name buyers see (defaults to business_name). */
  shop_name?: string;
  business_category: BusinessCategory;
  business_address?: string;
  bio?: string;
  cac_registration?: string;
  tin?: string;
  cac_verified?: boolean;
  tin_verified?: boolean;
  address_verified?: boolean;
  logo?: string | null;
  /** Payout account, set only through the verified bank flow. */
  bank_details?: BankDetails | null;
  /** Per type: { status: 'pending'|'approved'|'rejected', reason?, id? }. A missing type means not submitted. */
  verification_status?: Partial<Record<'cac' | 'tin' | 'address' | 'bank', VerificationInfo>>;
}

export interface BankDetails {
  bank_name: string;
  bank_code: string;
  account_number: string;
  account_name: string;
  bank_identity_status?: 'draft' | 'pending' | 'verified' | 'rejected' | string;
}

export interface Bank {
  name: string;
  code: string;
}

export interface BankLookup {
  account_name: string;
  account_number: string;
  bank_code: string;
  bank_name: string;
  /** Hint only: the account name shares a word with your name or business name. */
  name_matches_profile: boolean;
}

export interface VerificationInfo {
  id?: string;
  status: 'pending' | 'approved' | 'verified' | 'rejected' | string;
  reason?: string | null;
  /** True when staff revoked an approved verification. `reason` then holds the revocation reason. */
  revoked?: boolean;
  /** ISO deadline to re-submit a revoked verification. */
  reverify_by?: string | null;
  revoke_basis?: 'investigation' | 'disciplinary' | 'vendor_request' | null;
}

export interface FullProfile {
  user: UserProfile;
  vendor_profile?: VendorProfile;
}

// Exact values from BusinessCategoryEnum in the API spec
export type BusinessCategory =
  | 'fashion'
  | 'beauty_hair'
  | 'home_living'
  | 'food_drinks'
  | 'baby_kids'
  | 'books_stationery'
  | 'health_wellness';

// Product Types (matches API ProductService schema)
export type ItemType = 'product' | 'service';

export interface ProductImage {
  id: string;
  image_url: string;
}

export interface ProductService {
  id: string;
  /** VAT rate as a decimal string, e.g. "0.075" (backend). */
  vat_rate?: string;
  /** price with VAT added when the price excludes it: what the buyer pays per unit before add-ons. */
  price_with_vat?: string;
  owner: string;
  owner_name: string;
  title: string;
  description?: string;
  taxonomy_path: string;
  price: string;
  tax_inclusive: boolean;
  item_type: ItemType;
  addons: AddOn[];
  /** Options such as size or colour. When present, buyers must choose one. */
  variants?: ProductVariant[];
  images: ProductImage[];
  /** Exact stock, only returned to the owning vendor. Products with variants keep stock on each variant. */
  stock_quantity?: number;
  in_stock?: boolean;
  created_at: string;
  updated_at: string;
  average_rating: string;
  review_count: string;
  /** Where the shop is. Empty when the vendor has not set a location. */
  shop_state?: string;
  /** The shop's LGA. */
  shop_city?: string;
  /** A ward of the LGA, or ''. */
  shop_area?: string;
  /** Only when the list was filtered "near me": rounded distance to the shop. */
  distance_km?: number | null;
  /** True when the shop has no pin and its area/LGA centre was used. */
  distance_approx?: boolean | null;
  /** Best live sale from the shop (promos app). */
  sale?: ProductSale | null;
  /** The signed-in viewer saved this product. */
  is_saved?: boolean;
}

// Backward-compat alias
export type Product = ProductService;

export interface ProductServiceCreate {
  title: string;
  description?: string;
  price: string;
  tax_inclusive?: boolean;
  item_type: ItemType;
  stock?: number; // local UI only — not persisted to backend
  taxonomy_id?: string; // UUID of the selected Taxonomy node
  images?: File[];
  deleted_image_ids?: string[]; // update only
}

// Backward-compat alias
export type ProductCreate = ProductServiceCreate;

// Category / Taxonomy Types
// The API uses a single self-referencing Taxonomy model with infinite nesting via `parent`.
export interface Category {
  id: string;
  name: string;
  parent: string | null; // UUID of parent node, null for root categories
  subcategories: any;    // nested children returned by the API (may be array or URL string)
}

// Cart Types
export interface SubCart {
  id: string;
  vendor_id: string;
  vendor_name: string;
  items: CartItem[];
}

export interface Cart {
  id: string;
  user: string;
  subcarts: SubCart[]; // Updated to match spec
}

export interface CartItem {
  id: string;
  subcart: string;
  product: string;
  product_details: Product;
  quantity: number;
  variant: string | null;
  variant_details?: ProductVariant | null;
  selected_addons: string[];
  addon_details: AddOn[];
  total_price: string;
}

export interface ProductVariant {
  id: string;
  product?: string;
  /** e.g. { size: "XL", color: "Red" } */
  attributes: Record<string, string>;
  /** "XL / Red" */
  label: string;
  sku?: string | null;
  /** Absolute price that replaces the product price. null/absent = product price. */
  price_override?: string | null;
  /** Exact stock, only returned to the owning vendor. */
  stock_quantity?: number;
  in_stock: boolean;
  images?: { id: string; image_url: string }[];
}

export interface AddOn {
  id: string; // Updated from number to UUID string
  product_service: string;
  title: string;
  description?: string;
  price: string;
  tax_inclusive: boolean;
  images?: { id: string; image_url: string }[];
  created_at?: string;
}

export interface AddToCartRequest {
  product_id: string;
  quantity?: number;
  /** Required when the product has variants. */
  variant_id?: string | null;
  /** @deprecated use variant_id */
  variant?: string | null;
  addon_ids?: string[];
}

export interface UpdateCartItemRequest {
  quantity?: number;
  variant?: string | null;
  selected_addons?: string[];
}

// Auth Request Types
export interface PasswordChangeRequest {
  old_password: string;
  old_password1?: string;
  new_password: string;
}

export interface TokenBlacklistRequest {
  refresh: string;
}

// Order Types (matches API Order schema)
export type OrderStatus =
  | 'pending_vendor_review'
  | 'pending_customer_approval'
  | 'awaiting_shipping_details'
  | 'shipping_set'
  | 'pickup_requested'
  | 'fee_quoted'
  | 'awaiting_payment'
  | 'paid'
  | 'shipped'
  | 'delivered'
  | 'disputed'
  | 'completed'
  | 'cancelled';

export type ShippingType = 'pickup' | 'delivery';

export type WorkflowStepState = 'done' | 'current' | 'upcoming';

/** From OrderSerializer.workflow (commerce/workflow.py). `actions` is what the current user may do right now. */
export interface OrderWorkflow {
  role: 'customer' | 'vendor' | 'viewer';
  current: string | null;
  waiting_on: 'customer' | 'vendor' | null;
  steps: { key: string; label: string; owner: 'customer' | 'vendor' | 'system'; state: WorkflowStepState }[];
  actions: string[];
  blocked_reason: string | null;
  /** The shop asked to cancel this PAID order; the customer must agree (refund) or decline (shop ships). */
  cancel_request?: { reason: string; requested_at: string } | null;
  /** Vendor only, when it may cancel: reasons to pick from (code + label). */
  cancel_reasons?: { code: string; label: string }[];
}

export interface Order {
  id: string;
  customer: string;
  vendor: string;
  vendor_name: string;
  /** The seller's USER id (chat recipient). `vendor` is the VendorProfile id. Present once the backend serializer is deployed. */
  vendor_user_id?: string;
  customer_name?: string;
  /** Step tracker and allowed actions for the signed-in user. Present once the commerce serializers are deployed. */
  workflow?: OrderWorkflow;
  status: OrderStatus;
  shipping_type: ShippingType | null;
  shipping_address: string | null;
  /** Delivery pin (older orders only; checkout no longer asks for one). */
  shipping_lat?: string | null;
  shipping_lng?: string | null;
  shipping_fee: string;
  grand_total: string;
  items: OrderItem[];
  confirmation_code: string;
  delivery_proof_image: string | null;
  delivered_at: string | null;
  created_at: string;
  /** Real step times for the order timeline (null when the step has not happened). */
  updated_at?: string;
  paid_at?: string | null;
  shipped_at?: string | null;
  /** Last moment the buyer can report a problem after delivery (payout follows). */
  dispute_until?: string | null;
  /** Who cancelled a cancelled order: customer, vendor, system (time limit) or staff. '' on older orders. */
  cancelled_by?: 'customer' | 'vendor' | 'system' | 'staff' | '';
  /** Why it was cancelled (the reason given, or the automatic reason). */
  cancel_reason?: string;
  /** Refund of a paid, cancelled order: '' | pending | processing | refunded | failed. */
  refund_status?: string;
  /** First time the order reached each status (ISO), e.g. { fee_quoted: '2026-12-18T10:04:00Z' }. */
  status_times?: Partial<Record<string, string>>;
  /** Customer only: their report of the shop's cancellation, or null if not reported. */
  cancel_report?: { status: 'open' | 'actioned' | 'dismissed' } | null;
  /** Discounts (promos app). null for orders placed before promos existed. */
  pricing?: OrderPricing | null;
}

export interface OrderDiscountLine {
  label: string;
  title: string;
  item_id: string | null;
  amount: string;
  /** vendor = a shop sale (lowers the shop's takings); platform = a ShopSafeNG promo (vendor payout unchanged). */
  funded_by: 'vendor' | 'platform';
}

export interface OrderPricing {
  vendor_discount: string;
  platform_discount: string;
  promo_code: string;
  promo_name: string;
  lines: OrderDiscountLine[];
  /** e.g. why a promo no longer applies after the vendor changed the order. */
  note: string;
  locked: boolean;
}

/** Best live shop sale on a product card. */
export interface ProductSale {
  id: string;
  name: string;
  kind: 'percent' | 'fixed' | 'bogo';
  label: string;
  /** Price after the sale (same basis as `price`); null for buy-X-get-Y. */
  price_after: string | null;
  percent: number | null;
  ends_at: string | null;
  /** true when the sale needs a minimum spend or item count in the shop. */
  conditions: boolean;
}

export interface OrderItem {
  id: string;
  product: string;
  product_details: ProductService;
  quantity: number;
  vendor_proposed_quantity: number | null;
  active_quantity: string;
  variant: string | null;
  selected_addons: string[];
  addon_details: AddOn[];
  total_price: string;
  /** One unit (VAT and add-ons included), frozen when the order was placed. Null on very old orders. */
  unit_price?: string | null;
  unit_tax?: string | null;
}

export interface CreateOrderRequest {
  target_type: 'cart' | 'subcart' | 'item';
  target_id: string;
  /** ShopSafeNG promo code. On a single shop a code that does not work stops the order (400 promo_code). */
  promo_code?: string;
}

export interface OrderFilters {
  status?: OrderStatus;
  page?: number;
  page_size?: number;
}

// Transaction Types
export type TransactionStatus = 'processing' | 'completed' | 'cancelled';

export interface Transaction {
  id: string;
  order: string;
  product: string;
  vendor: string;
  quantity: number;
  selected_addons: AddOn[];
  total_price: string;
  tax_amount: string;
  platform_fee: string;
  vendor_payout: string;
  status: TransactionStatus;
  created_at: string;
  updated_at: string;
}

// Review Types — matches spec ReviewRequest / Review schemas
export interface Review {
  id: string;
  customer: string;
  product: string | null;  // nullable UUID
  order: string | null;    // nullable UUID
  rating: number;          // 1-5
  comment?: string;
  created_at: string;
  reviewer_name?: string;  // "Ada O." from the reviews API
}

export interface CreateReviewRequest {
  product?: string | null; // UUID of the product
  order?: string | null;   // UUID of the order
  rating: number;
  comment?: string;
}

// Social - Post Types
export interface Post {
  id: number;
  vendor: UserProfile;
  caption: string;
  media?: string[]; // URLs
  likes_count: number;
  comments_count: number;
  shares_count: number;
  is_liked?: boolean; // If current user has liked
  created_at: string;
  updated_at: string;
}

export interface CreatePostRequest {
  caption: string;
  media?: File[];
  /** Your own products to tag on the post (at most 5). */
  product_ids?: string[];
  /** S3 keys from POST /api/posts/video-upload (lib/feed/video.ts). */
  video_keys?: string[];
  /** Poster frames for those videos, same order. */
  posters?: (Blob | null)[];
}

// Social - Like Types
export interface Like {
  id: number;
  user: UserProfile;
  post: number;
  created_at: string;
}

export interface CreateLikeRequest {
  post: number;
}

// Social - Comment Types
export interface Comment {
  id: number;
  user: UserProfile;
  post: number;
  comment: string;
  created_at: string;
  updated_at: string;
}

export interface CreateCommentRequest {
  post: number;
  comment: string;
}

// Social - Follow Types
export interface Follow {
  id: number;
  follower: UserProfile;
  followed_vendor: string; // UUID
  created_at: string;
}

export interface CreateFollowRequest {
  followed_vendor: string; // UUID
}

// API Response Types
export interface PaginatedResponse<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

export interface APIError {
  status: 'error';
  message: string;
  errors?: Record<string, string[]>;
}

export interface APISuccess<T> {
  status: 'success';
  data: T;
  message?: string;
}

// Filter & Query Types
export interface ProductFilters {
  category?: string; // Updated to string (UUID)
  vendor?: string;
  item_type?: ItemType;
  min_price?: number;
  max_price?: number;
  search?: string;
  is_active?: boolean;
  ordering?: 'price' | '-price' | 'created_at' | '-created_at' | 'name';
  page?: number;
  page_size?: number;
}

export interface PostFilters {
  /** VendorProfile id: posts of one storefront. */
  vendor?: string;
  /** User id: posts of one account. */
  user?: string;
  /** true: the signed-in vendor's own posts. */
  mine?: boolean;
  page?: number;
  page_size?: number;
}

// Payment Types — matches spec Payment schema exactly
export type PaymentStatus = 'pending' | 'successful' | 'failed';

export interface Payment {
  id: string;
  order: string | null;
  total_amount: string;
  vat_amount: string;
  platform_fee: string;
  vendor_payout_amount: string;
  status: PaymentStatus;
  tx_ref: string;
  monnify_ref: string;
  is_settled_to_vendor: boolean;
  created_at: string;
  updated_at: string;
}

export interface CheckoutInitRequest {
  order_id: string;
}

export interface CheckoutInitResponse {
  checkout_url: string;
  transaction_reference: string;
}

export interface DirectCardChargeRequest {
  transaction_reference: string;
  number: string;
  expiryMonth: string;
  expiryYear: string;
  cvv: string;
  pin?: string;
}

export interface BankTransferInitRequest {
  transaction_reference: string;
  bank_code?: string;
}

export interface OTPAuthorizeRequest {
  transaction_reference: string;
  token_id: string;
  token: string;
}

// Order flow step types
export interface SetShippingRequest {
  shipping_type: 'delivery' | 'pickup';
  shipping_address?: string;
  shipping_lat?: number;
  shipping_lng?: number;
}

export interface CustomerApprovalRequest {
  action: 'accept' | 'reject';
}

export interface CustomerPaymentDecisionRequest {
  action: 'pay' | 'cancel';
}

export interface ConfirmHandoverRequest {
  code: string;
}

export interface RaiseDisputeRequest {
  email: string;   // required by spec
  reason: string;
}

// Message / Chat Types
export interface Message {
  id: string;
  sender: string;
  recipient: string;
  content: string;
  is_edited: boolean;
  created_at: string;
  can_be_edited: string;
}

export interface SendMessageRequest {
  recipient: string;
  content: string;
}

// Notification Types
export interface Notification {
  id: number;
  recipient: string;
  /** Public identity of whoever caused it. Do not render its id or username; use actor_name / message. */
  actor: Partial<UserProfile> | null;
  /** Business name for a vendor, person name for a customer. Never an id. Present once the backend patch is live. */
  actor_name?: string;
  actor_avatar?: string | null;
  /** The finished sentence, e.g. "Ada Stores accepted your order. Please add your shipping details." */
  message?: string;
  count?: number;
  data?: Record<string, unknown> | null;
  /** What it is about: like | comment | share | follow | order | dispute | support | refund | payout | weekly_digest | other. */
  kind?: string;
  /** The post a like / comment / share is about. */
  post_id?: string | null;
  verb: string;
  target_type: string;
  target_object_id: number | null;
  is_read: boolean;
  created_at: string;
}