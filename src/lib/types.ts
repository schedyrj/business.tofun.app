/**
 * API modelləri — backend-in JSON formaları (docs/api-reference.md).
 * Mobil tətbiqin `lib/models/**` siniflərinin TypeScript qarşılığıdır.
 */

import type { VenueBrand } from './api/brands';

export type Locale = 'az' | 'en' | 'ru' | 'tr';

// ── Auth ────────────────────────────────────────────────────

export type NextAction =
  | 'GO_MAIN'
  | 'START_PHONE_OTP'
  | 'ENTER_PASSWORD'
  | 'COLLECT_REGISTRATION_INFO'
  | 'COLLECT_NAME'
  | 'VERIFY_OTP'
  | (string & {});

export type OtpStart = {
  verification_id: string;
  phone: string;
  preferred_channel?: string;
  actual_channel?: string;
  otp_ttl_seconds?: number;
  max_resends?: number;
  resend_schedule_seconds?: number[];
  lock_after_max_resends_seconds?: number;
  next_action: NextAction;
};

export type AuthResult = {
  flow?: string;
  user_status?: string;
  next_action: NextAction;
  signup_session_key?: string | null;
  social_session_id?: string | null;
  required_steps?: string[];
  user?: { user_id?: string | number; auth_type?: string; phone_verified?: boolean } | null;
};

export type EmailStart = {
  flow?: string;
  signup_session_key: string;
  required_steps?: string[];
  next_action: NextAction;
};

export type Profile = {
  id: number;
  person?: {
    id?: number;
    fname?: string;
    lname?: string;
    first_name?: string;
    last_name?: string;
    phone?: string;
    email?: string | null;
    photo_url?: string | null;
    birth_date?: string | null;
    gender?: number | null;
  };
  phone_verified?: boolean;
  email_verified?: boolean;
  linked_providers?: string[];
};

// ── Venue ───────────────────────────────────────────────────

export type AccessLevel = 'owner' | 'staff';

export type VenuePermission =
  | 'calendar.manage'
  | 'staff.manage'
  | 'services.manage'
  | 'payments.manage'
  | 'referral.manage'
  | 'settings.manage';

export const ALL_PERMISSIONS: VenuePermission[] = [
  'calendar.manage',
  'staff.manage',
  'services.manage',
  'payments.manage',
  'referral.manage',
  'settings.manage',
];

export type WorkingHour = {
  weekday: number;
  is_closed: boolean;
  open_time: string | null;
  close_time: string | null;
};

export type Venue = {
  id: number;
  name: string;
  legal_name?: string | null;
  description?: string | null;
  category?: string | null;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
  timezone?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  logo_url?: string | null;
  cover_url?: string | null;
  hours_summary?: string | null;
  rating?: number | null;
  review_count?: number | null;
  is_active?: boolean;
  access_level?: AccessLevel;
  permissions?: VenuePermission[];
  working_hours?: WorkingHour[];
  /** Məkan və filial (S1) — köhnə server göndərmirsə yoxdur. */
  brand?: VenueBrand | null;
};

export type GlobalCategory = { id: number; name: string; icon_key?: string | null };

export type VenueOverview = {
  date: string;
  revenue_today: number;
  revenue_today_change_percent: number | null;
  revenue_week: number;
  revenue_week_change_percent: number | null;
  revenue_month: number;
  revenue_month_change_percent: number | null;
  appointments_count: number;
  remaining_count: number;
  pending_requests: number;
  completed_percent: number;
  total_services: number;
  confirmed_count: number;
  pending_count: number;
  done_count: number;
  cancelled_count: number;
  unread_notifications: number;
  staff_today: { id: number; name: string; photo_url?: string | null; service?: string | null; status: string }[];
  recent_activity: {
    id: number;
    kind: string;
    title: string;
    subtitle?: string | null;
    occurred_at: string;
  }[];
};

export type StatsPeriod = 'week' | 'month' | 'quarter' | 'year';

export type VenueStats = {
  period: string;
  from: string;
  to: string;
  revenue: number;
  previous_revenue: number;
  revenue_change_percent: number | null;
  service_revenue: number;
  fee_revenue: number;
  refunds: number;
  top_service_name: string | null;
  top_service_bookings: number;
  top_service_change_percent: number | null;
  top_staff_name: string | null;
  top_staff_revenue: number;
  top_staff_change_percent: number | null;
  average_booking: number;
  average_booking_change_percent: number | null;
  cancellation_rate: number;
  cancellation_change_percent: number | null;
  no_show_rate: number;
  no_show_change_percent: number | null;
};

export type MyStats = {
  staff_id: number;
  revenue: number;
  previous_revenue: number;
  revenue_change_percent: number | null;
  bookings_count: number;
  completed_count: number;
  completed_change_percent: number | null;
  cancelled_count: number;
  no_show_count: number;
  average_booking: number;
  average_booking_change_percent: number | null;
  cancellation_rate: number;
  no_show_rate: number;
  top_service_name: string | null;
  top_service_bookings: number;
  rating: number | null;
  rating_count: number;
  period: string;
  from: string;
  to: string;
};

export type BusinessHoursDay = {
  weekday: number;
  is_open: boolean;
  open_minutes: number | null;
  /** Açılışdan tezdirsə ertəsi gündür (11:00–02:00 = 660 → 120). */
  close_minutes: number | null;
  overnight?: boolean;
};

/** Xüsusi gün (bayram, təmir): bağlı və ya fərqli saat. */
export type SpecialDay = {
  id: number;
  starts_on: string;
  ends_on: string;
  is_open: boolean;
  open_minutes: number | null;
  close_minutes: number | null;
  overnight: boolean;
  note: string | null;
  repeats_yearly: boolean;
  /** Növbəti tətbiq olunduğu gün; keçmişdirsə null. */
  next_on: string | null;
  past: boolean;
  /** Yalnız yazandan sonra: bağlanan saatlara düşən rezervlər. */
  bookings_affected?: number;
};

export type SpecialDayInput = {
  starts_on: string;
  ends_on: string | null;
  is_open: boolean;
  open_minutes: number | null;
  close_minutes: number | null;
  note: string | null;
  repeats_yearly: boolean;
};

export type BookingRules = {
  approval_required: boolean;
  buffer_minutes: number;
  cancellation_hours: number;
  max_future_days: number;
};

export type TaxSettings = {
  vat_percent: number;
  service_tax_percent: number;
  prices_include_tax: boolean;
};

export type CancellationPolicy = {
  cancellation_hours: number;
  charge_cancellation_fee: boolean;
  cancellation_fee_percent: number;
  charge_no_show_fee: boolean;
  no_show_fee_percent: number;
  limits: {
    max_cancellation_fee_percent: number;
    max_no_show_fee_percent: number;
    min_cancellation_hours: number;
    max_cancellation_hours: number;
  };
  service_overrides: {
    service_id: number;
    name: string;
    cancellation_fee_percent: number | null;
    no_show_fee_percent: number | null;
  }[];
};

// ── Booking ─────────────────────────────────────────────────

export type AppointmentStatus = 'pending' | 'confirmed' | 'completed' | 'cancelled' | 'no_show';

export type AppointmentLine = {
  id?: number;
  service_id: number;
  name: string;
  price: number;
  duration_minutes: number;
  staff_id?: number | null;
  staff_name?: string | null;
};

export type ChargeKind = 'service' | 'cancellation_fee' | 'no_show_fee' | 'refund';

export type Charge = {
  id: number;
  appointment_id: number;
  staff_id: number | null;
  parent_charge_id: number | null;
  kind: ChargeKind;
  status: 'pending' | 'paid' | 'failed' | 'cancelled';
  method: string | null;
  amount: number;
  currency: string;
  fee_percent: number | null;
  occurred_at: string;
  note: string | null;
};

export type RescheduleOfferData = {
  id: number;
  status: string;
  staff_id?: number | null;
  start_at: string;
  end_at: string;
  original_start_at?: string | null;
  expires_at?: string | null;
  note?: string | null;
  proposed_at?: string | null;
};

export type Appointment = {
  id: number;
  merchant_id: number;
  customer_name: string;
  customer_phone?: string | null;
  customer_photo_url?: string | null;
  staff_name?: string | null;
  staff_id?: number | null;
  staff_photo_url?: string | null;
  services: AppointmentLine[];
  start_at: string;
  end_at?: string | null;
  status: AppointmentStatus;
  total_price: number;
  note?: string | null;
  currency?: string | null;
  payment_method?: string | null;
  cancelled_by?: 'customer' | 'business' | 'system' | null;
  cancelled_at?: string | null;
  cancellation_reason?: string | null;
  charges?: Charge[];
  visit_count?: number | null;
  reschedule?: RescheduleOfferData | null;
  client_history?: Record<string, unknown> | null;
  policy?: Record<string, unknown> | null;
};

export type CheckoutCharge = {
  id: number;
  status: 'preparing' | 'waiting' | 'paid' | 'failed' | 'expired' | 'cancelled' | 'unavailable';
  url: string | null;
  expires_at: string | null;
  amount: number;
  percent: number | null;
  commission: number | null;
  net: number | null;
  failure_code?: string | null;
};

export type Checkout = {
  appointment_id: number;
  status: AppointmentStatus;
  client: { name: string; returning: boolean } | null;
  starts_at: string;
  lines: { id: number; name: string; staff_name?: string | null; price: number; paid_by: 'due' | 'block' | 'online' }[];
  currency: string;
  total: number;
  online: { amount: number; commission: number; net: number; percent: number } | null;
  block: { amount: number; commission: number; net: number; percent: number; status: string } | null;
  due: number;
  card: { mode: 'link' | 'record'; percent: number; commission: number; net: number; rule: string };
  cash: { allowed: boolean };
  charge: CheckoutCharge | null;
  state: 'open' | 'waiting' | 'done';
};

// ── Catalog ─────────────────────────────────────────────────

export type ServiceCategory = {
  id: number;
  merchant_id?: number;
  name: string;
  description?: string | null;
  sort_order?: number;
  service_count?: number;
  global_service_category_id?: number | null;
  icon_key?: string | null;
  needs_global_category?: boolean;
};

export type ServiceGender = 0 | 1 | 2;

export type Service = {
  id: number;
  merchant_id?: number;
  name: string;
  description?: string | null;
  price: number;
  currency?: string;
  duration_minutes: number;
  gender: ServiceGender;
  service_category_id?: number | null;
  category_name?: string | null;
  image_url?: string | null;
  is_active: boolean;
  staff_count?: number;
  rating?: number | null;
  review_count?: number | null;
  cancellation_fee_percent?: number | null;
  no_show_fee_percent?: number | null;
};

export type ServicePayload = {
  venue_id: number;
  name: string;
  description?: string | null;
  price: number;
  currency?: string;
  duration_minutes: number;
  gender: ServiceGender;
  service_category_id?: number | null;
  image_url?: string | null;
  is_active?: boolean;
};

// ── Workforce ───────────────────────────────────────────────

export type StaffStatus = 'working_today' | 'off_today' | 'on_leave' | 'available' | (string & {});

export type AccessStatus = 'none' | 'verifying' | 'invited' | 'accepted' | 'declined' | 'ended';

export type Staff = {
  id: number;
  merchant_id: number;
  fname: string;
  lname: string;
  title?: string | null;
  bio?: string | null;
  photo_url?: string | null;
  phone?: string | null;
  email?: string | null;
  employment_type?: string | null;
  schedule_summary?: string | null;
  is_active: boolean;
  access_status?: AccessStatus;
  has_access?: boolean;
  service_ids?: number[];
  service_prices?: { service_id: number; price: number | null; duration_minutes?: number | null }[];
  status?: StaffStatus;
  status_reason?: string | null;
  appointments_today?: number;
  leave_until?: string | null;
  today_start_minutes?: number | null;
  today_end_minutes?: number | null;
  venue_role_id?: number | null;
  /** Eyni adam başqa filiallarda da işləyə bilər (S2). */
  person_id?: number | null;
  branch_venue_ids?: number[];
};

export type StaffPerformance = {
  id: number;
  name: string;
  photo_url?: string | null;
  role?: string | null;
  services_count: number;
  bookings_count: number;
  average_ticket: number;
  cancellation_rate: number;
  no_show_rate: number;
  revenue: number;
  fee_revenue: number;
  change_percent: number | null;
};

export type ScheduleDay = {
  weekday: number;
  is_working: boolean;
  start_minutes: number | null;
  end_minutes: number | null;
  follows_venue_hours?: boolean;
};

export type ScheduleException = {
  id: number;
  date: string;
  is_working: boolean;
  start_minutes: number | null;
  end_minutes: number | null;
  reason?: string | null;
};

export type LeaveType = 'vacation' | 'sick' | 'personal' | 'other' | (string & {});

export type Leave = {
  id: number;
  starts_on: string;
  ends_on: string;
  leave_type: LeaveType;
  status?: string;
  start_minutes: number | null;
  end_minutes: number | null;
  days?: number;
  reason?: string | null;
};

/**
 * Blok və ya MANUAL REZERV — `GET /workforce/blocks`. Manual rezerv adı olan
 * blokdur: işçi məşğuldur, müştəri tətbiqi saatı dolu görür, pul yoxdur.
 * "Kim üçün" sahələri istəyə görədir; hamısı boşdursa `is_specified: false`.
 * Vaxtlar salonun divar saatıdır, ofsetsiz.
 */
export type ManualReservation = {
  id: number;
  staff_id: number;
  starts_at: string;
  ends_at: string;
  minutes: number;
  reason: string | null;
  first_name: string | null;
  last_name: string | null;
  customer_name: string | null;
  phone: string | null;
  service_id: number | null;
  service_name: string | null;
  is_specified: boolean;
  /** Yalnız məkan üzrə siyahıda gəlir. */
  staff_name?: string | null;
  slots_affected?: number | null;
};

export type ManualReservationPayload = {
  starts_at: string;
  ends_at?: string;
  service_id?: number | null;
  first_name?: string | null;
  last_name?: string | null;
  phone?: string | null;
  reason?: string | null;
  /** Yalnız dəyişmədə: rezervi başqa işçiyə keçirir. */
  staff_id?: number;
};

/** Rezerv formasının seçimləri — `GET /workforce/blocks/options`. */
export type ReservationOptions = {
  /** Sahib və ya `calendar.manage`: istənilən işçi. Əks halda yalnız özü. */
  can_choose_staff: boolean;
  staff: {
    id: number;
    name: string;
    photo_url?: string | null;
    services: { id: number; name: string; duration_min: number }[];
  }[];
};

export type StaffSchedule = {
  staff_id: number;
  follows_venue_hours: boolean;
  week: ScheduleDay[];
  venue_hours: BusinessHoursDay[];
  exceptions: ScheduleException[];
  leave: Leave[];
  summary?: string | null;
};

export type PhoneLookup = { status: 'already_here' | 'works_elsewhere' | 'available' | 'incomplete' | (string & {}) };

// ── Money ───────────────────────────────────────────────────

export type PaymentStatus = 'paid' | 'pending' | 'refunded' | 'failed' | 'cancelled' | (string & {});

export type Payment = {
  id: number;
  appointment_id: number | null;
  customer_name: string | null;
  customer_photo_url?: string | null;
  customer_phone?: string | null;
  service_name: string | null;
  staff_name?: string | null;
  kind: string;
  occurred_at: string;
  amount: number;
  service_amount?: number;
  tax_amount?: number;
  tax_percent?: number;
  method?: string | null;
  card_brand?: string | null;
  transaction_code?: string | null;
  status: PaymentStatus;
  note?: string | null;
  channel?: 'card' | 'terminal' | 'cash' | null;
  commission?: { percent: number; amount: number; rule: string } | null;
  net?: number | null;
  payout_date?: string | null;
  receipt?: { number: string; url: string } | null;
};

export type PaymentDetail = Payment & {
  parts?: { source: string; amount: number; commission: number; net: number; occurred_at: string }[];
  card?: { masked_pan?: string; brand?: string; bank?: string } | null;
  payout?: { date: string | null; paid_out_at: string | null } | null;
  refunds?: { id: number; amount: number; commission_returned: number; occurred_at: string; note?: string | null }[];
};

export type PaymentMonthly = {
  month: string;
  currency: string;
  card: { count: number; gross: number; commission: number; refunds: number; net: number };
  other: { count: number; amount: number };
  rate: { percent: number; rule: string };
  months: string[];
};

export type PaymentSummary = { today: number; this_week: number; refunds: number };

export type Commission = {
  currency: string;
  card: { percent: number; rule: string; valid_from: string | null };
  cash: { percent: number };
  next: { percent: number; rule: string; valid_from: string | null } | null;
  notice_days: number;
  example: { amount: number; commission: number; net: number };
};

// ── Feedback ────────────────────────────────────────────────

export type Review = {
  id: number;
  customer_name: string;
  customer_photo_url?: string | null;
  service_name?: string | null;
  staff_name?: string | null;
  created_at: string;
  rating: number;
  comment?: string | null;
  report?: { status?: string } | null;
};

export type ReviewSummary = {
  average: number;
  total_count: number;
  venue_name?: string;
  venue_rating?: number;
  distribution: Record<string, number>;
};

export type NotificationKind =
  | 'booking'
  | 'cancellation'
  | 'payment'
  | 'staff'
  | 'staff_request'
  | 'referral'
  | (string & {});

export type AppNotification = {
  id: number;
  kind: NotificationKind;
  title: string;
  body: string;
  created_at: string;
  is_read: boolean;
  subject_type?: string | null;
  subject_id?: number | null;
};

export type UploadedMedia = {
  path: string;
  url: string | null;
  mime: string;
  size: number;
  original_name: string;
};

export type MediaCollection =
  | 'avatar'
  | 'venue_logo'
  | 'venue_cover'
  | 'venue_photo'
  | 'service_photo'
  | 'staff_photo'
  | 'business_document'
  | 'menu_photo';

export type VenuePhoto = {
  id: number;
  photo_url: string;
  url?: string | null;
  is_cover: boolean;
  sort_order?: number;
};

// ── Onboarding / verification ───────────────────────────────

export type RequiredDocument = {
  code: string;
  label?: string | null;
  description?: string | null;
  is_required: boolean;
  source?: 'upload' | 'form' | string;
  formats?: string[];
  max_size_mb?: number;
  sample_url?: string | null;
  video_url?: string | null;
};

export type LegalForm = {
  code: string;
  label?: string | null;
  description?: string | null;
  is_active: boolean;
  documents: RequiredDocument[];
};

export type VenueDocument = {
  id: number;
  kind: string;
  status: 'pending' | 'approved' | 'rejected' | string;
  original_name?: string | null;
  mime?: string | null;
  size_bytes?: number | null;
  note?: string | null;
  uploaded_at?: string | null;
  download_path?: string | null;
  can_replace?: boolean;
};

export type VerificationStatus = 'draft' | 'submitted' | 'approved' | 'rejected';

export type VenueVerification = {
  status: VerificationStatus;
  available: boolean;
  submitted_at?: string | null;
  reviewed_at?: string | null;
  rejection_reason?: string | null;
  documents: VenueDocument[];
  legal_form?: string | null;
  checklist?: RequiredDocument[];
  required_kinds?: string[];
  missing?: string[];
  photos?: number;
  photos_required?: number;
  photos_missing?: number;
  can_edit: boolean;
  can_submit: boolean;
  contract?: { original_name?: string | null; mime?: string | null; size_bytes?: number | null; uploaded_at?: string | null; download_path?: string | null } | null;
  contract_accepted_at?: string | null;
  needs_contract_ack?: boolean;
};

export type PlatformSettings = Record<string, unknown> & {
  business_agreement_url?: string;
  terms_of_service_url?: string;
  commission_terms_url?: string;
  privacy_policy_url?: string;
};

// ── Invite & Earn ───────────────────────────────────────────

export type ReferralRules = {
  currency: string;
  business: { bonus: number; required_bookings: number; required_clients: number; days: number; monthly_cap: number };
  client: { bonus: number; days: number; monthly_cap: number };
  hold_hours: number;
  bonus_expiry_months: number;
  min_withdrawal: number;
  sms_cooldown_hours: number;
  sms_daily_limit: number;
};

export type WalletBalance = { available: number; pending: number; earned: number; used: number; expired: number; currency: string };

export type ReferralHub = {
  code: string;
  links: { business: string; client: string };
  wallet: WalletBalance;
  programs: {
    business: { bonus: number; days: number; invited: number; active: number };
    client: { bonus: number; days: number; invited: number; active: number; month_bonuses: number; month_cap: number };
  };
  rules: ReferralRules;
};

export type ReferralItem = {
  id: number;
  program: 'business' | 'client';
  status: string;
  ui_status: 'active' | 'pending' | 'expired' | 'rejected' | 'capped' | string;
  name: string;
  initials?: string;
  step: number;
  steps: number;
  progress?: { bookings: number; required_bookings: number; clients: number; required_clients: number } | null;
  days_left?: number | null;
  deadline_at?: string | null;
  bonus: { amount: number; state: 'pending' | 'paid' | 'none' };
  signed_up_at?: string | null;
  paid_at?: string | null;
  reason_code?: string | null;
};

export type ReferralCounts = Record<'business' | 'client', Record<string, number>>;

export type Wallet = {
  balance: WalletBalance;
  min_withdrawal: number;
  payout_account: { iban_masked: string; iban_last4: string; bank_name: string | null; holder: string | null; verified: boolean } | null;
  open_withdrawal: { id: number; amount: number; status: string; requested_at: string; iban_last4: string } | null;
  can_withdraw: boolean;
  withdraw_blocked_reason: string | null;
};

export type WalletEntry = {
  id: number;
  kind: string;
  amount: number;
  status: string;
  name?: string | null;
  title?: string | null;
  withdrawal_status?: string | null;
  available_at?: string | null;
  created_at: string;
};

// ── Rollar və icazələr ──────────────────────────────────────

export type VenueRole = {
  id: number;
  key: string;
  is_system: boolean;
  editable: boolean;
  permissions: VenuePermission[];
  staff_count: number;
};

export type VenueRoles = { permissions: VenuePermission[]; roles: VenueRole[] };

// ── Mesajlar (tofun_messenger) ──────────────────────────────

/** `1` — müştəri, `2` — məkan; `type`: `1` mətn, `2` şəkil. */
export type Conversation = {
  id: number;
  venue_id: number;
  customer_id: number;
  title: string;
  avatar_url: string;
  last_preview: string;
  last_type: number;
  last_side: number;
  last_message_at: string | null;
  unread: number;
  blocked: boolean;
  blocked_by_me: boolean;
  can_write: boolean;
};

export type ConversationDetail = Conversation & { their_read_up_to?: number };

export type ChatMessage = {
  id: number;
  conversation_id: number;
  sender_id: number;
  sender_side: number;
  type: number;
  body: string;
  created_at: string;
  media_path?: string;
  media_mime?: string;
  media_size_bytes?: number;
  media_width?: number;
  media_height?: number;
  client_id?: string;
};
