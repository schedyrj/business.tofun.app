import { api, messengerHttp } from './client';
import type {
  ChatMessage,
  Conversation,
  ConversationDetail,
  VenuePermission,
  VenueRoles,
  Appointment,
  AppointmentStatus,
  AppNotification,
  AuthResult,
  BookingRules,
  BusinessHoursDay,
  SpecialDay,
  SpecialDayInput,
  CancellationPolicy,
  Charge,
  Checkout,
  Commission,
  EmailStart,
  GlobalCategory,
  LegalForm,
  PlatformSettings,
  ReferralCounts,
  ReferralHub,
  ReferralItem,
  ReferralRules,
  Wallet,
  WalletEntry,
  VenueDocument,
  VenueVerification,
  Leave,
  ManualReservation,
  ManualReservationPayload,
  MediaCollection,
  MyStats,
  OtpStart,
  Payment,
  PaymentDetail,
  PaymentMonthly,
  PaymentSummary,
  PhoneLookup,
  Profile,
  ReservationOptions,
  Review,
  ReviewSummary,
  ScheduleDay,
  Service,
  ServiceCategory,
  ServicePayload,
  Staff,
  StaffPerformance,
  StaffSchedule,
  StatsPeriod,
  TaxSettings,
  UploadedMedia,
  Venue,
  VenueOverview,
  VenueStats,
} from '../types';

/** Mobil tətbiqin `services/**` qatının veb qarşılığı — bir yerdə, yol-yol. */

const venue = (id: number) => `/merchant/venue/${id}`;

// ── Auth ────────────────────────────────────────────────────

export const authApi = {
  startOtp: (phone: string, deviceId: string, extra?: { signup_session_key?: string; social_session_id?: string }) =>
    api.post<OtpStart>('/auth/phone/otp/start', {
      phone,
      device_id: deviceId,
      preferred_channel: 'sms',
      ...extra,
    }),
  verifyOtp: (verificationId: string, code: string, deviceId: string, extra?: { signup_session_key?: string; social_session_id?: string }) =>
    api.post<AuthResult>('/auth/phone/otp/verify', {
      verification_id: verificationId,
      otp_code: code,
      device_id: deviceId,
      ...extra,
    }),
  resendOtp: (verificationId: string) =>
    api.post<Partial<OtpStart>>('/auth/phone/otp/resend', { verification_id: verificationId }),
  startEmail: (email: string) => api.post<EmailStart>('/auth/email/start', { email }),
  loginEmail: (key: string, email: string, password: string, deviceId: string) =>
    api.post<AuthResult>('/auth/email/login', {
      signup_session_key: key,
      email,
      password,
      device_id: deviceId,
    }),
  signupComplete: (key: string, firstName: string, lastName: string, password: string) =>
    api.post<AuthResult>('/auth/signup/complete', {
      signup_session_key: key,
      first_name: firstName,
      last_name: lastName,
      password,
    }),
  socialStart: (body: {
    provider: 'google' | 'apple';
    provider_token: string;
    provider_user_id: string;
    email?: string | null;
    first_name?: string | null;
    last_name?: string | null;
    device_id: string;
  }) => api.post<AuthResult>('/auth/social/start', body),
  resetRequest: (identifier: string) => api.post<unknown>('/password/reset/request', { identifier }),
  changePassword: (current: string, password: string) =>
    api.post<unknown>('/password/change', { current_password: current, new_password: password }),
};

/**
 * Çıxış. `forgetBrowser` — "Güvənli çıxış": bu brauzer unudulur, növbəti
 * girişdə SMS kodu istənir. Adi çıxışda brauzer 10 günə qədər yadda qalır.
 */
export async function logout(options?: { forgetBrowser?: boolean }) {
  await fetch('/api/session/logout', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ forget_browser: options?.forgetBrowser === true }),
  }).catch(() => null);
}

/**
 * "Bu brauzeri xatırla" ilə giriş — SMS kodu olmadan. `true`: sessiya
 * cookie-ləri yazılıb, ana səhifəyə keçmək olar. `false`: adi SMS kodu.
 * Token heç vaxt JS-ə düşmür (httpOnly cookie, `/api/session/trusted`).
 */
export async function trustedLogin(phone: string, deviceId: string): Promise<boolean> {
  try {
    const res = await fetch('/api/session/trusted', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone, device_id: deviceId }),
    });
    const json = (await res.json().catch(() => null)) as { data?: { trusted?: boolean } } | null;
    return res.ok && json?.data?.trusted === true;
  } catch {
    return false;
  }
}

// ── Profile ─────────────────────────────────────────────────

export const profileApi = {
  get: () => api.get<Profile>('/profile'),
  update: (body: { fname?: string; lname?: string }) => api.put<Profile>('/profile', body),
  uploadPhoto: (file: File) => {
    const form = new FormData();
    form.append('photo', file);
    return api.upload<Profile>('/profile/photo', form);
  },
  deletePhoto: () => api.delete<unknown>('/profile/photo'),
  deleteAccount: () => api.delete<unknown>('/account/delete'),
};

// ── Media ───────────────────────────────────────────────────

export const mediaApi = {
  upload: (file: File, collection: MediaCollection, venueId?: number) => {
    const form = new FormData();
    form.append('file', file);
    form.append('collection', collection);
    if (venueId) form.append('venue_id', String(venueId));
    return api.upload<UploadedMedia>('/storage/upload', form);
  },
};

// ── Venue ───────────────────────────────────────────────────

export const venueApi = {
  list: () => api.get<Venue[]>('/merchant/venue/list'),
  get: (id: number) => api.get<Venue>(venue(id)),
  update: (id: number, body: Partial<Venue>) => api.put<Venue>(venue(id), body),
  register: (body: { name: string; legal_form?: string; invite_code?: string }) =>
    api.post<Venue>('/merchant/registration', body),
  overview: (id: number, date: string) => api.get<VenueOverview>(`${venue(id)}/overview`, { date }),
  stats: (id: number, q: { period?: StatsPeriod; date?: string; from?: string; to?: string }) =>
    api.get<VenueStats>(`${venue(id)}/stats`, q),
  myStats: (id: number, q: { period?: StatsPeriod; from?: string; to?: string }) =>
    api.get<MyStats>(`${venue(id)}/my-stats`, q),
  categories: (id: number) => api.get<GlobalCategory[]>(`${venue(id)}/categories`),
  setCategories: (id: number, ids: number[]) =>
    api.put<GlobalCategory[]>(`${venue(id)}/categories`, { category_ids: ids }),
  businessHours: (id: number) => api.get<BusinessHoursDay[]>(`${venue(id)}/business-hours`),
  saveBusinessHours: (id: number, days: BusinessHoursDay[]) =>
    api.put<BusinessHoursDay[]>(`${venue(id)}/business-hours`, { days }),
  specialDays: (id: number) => api.get<SpecialDay[]>(`${venue(id)}/business-hours/special-days`),
  createSpecialDay: (id: number, body: SpecialDayInput) =>
    api.post<SpecialDay>(`${venue(id)}/business-hours/special-days`, body),
  updateSpecialDay: (id: number, dayId: number, body: SpecialDayInput) =>
    api.put<SpecialDay>(`${venue(id)}/business-hours/special-days/${dayId}`, body),
  deleteSpecialDay: (id: number, dayId: number) => api.delete(`${venue(id)}/business-hours/special-days/${dayId}`),
  bookingRules: (id: number) => api.get<BookingRules>(`${venue(id)}/booking-rules`),
  saveBookingRules: (id: number, body: BookingRules) => api.put<BookingRules>(`${venue(id)}/booking-rules`, body),
  tax: (id: number) => api.get<TaxSettings>(`${venue(id)}/tax-settings`),
  saveTax: (id: number, body: TaxSettings) => api.put<TaxSettings>(`${venue(id)}/tax-settings`, body),
  cancellation: (id: number) => api.get<CancellationPolicy>(`${venue(id)}/cancellation-policy`),
  saveCancellation: (id: number, body: Partial<CancellationPolicy>) =>
    api.put<CancellationPolicy>(`${venue(id)}/cancellation-policy`, body),
  photos: (id: number) =>
    api.get<{
      photos: { id: number; url: string; path: string; caption?: string | null; sort_order: number; is_cover: boolean }[];
      count: number;
      minimum: number;
      missing: number;
    }>(`${venue(id)}/photos`),
  addPhoto: (id: number, path: string) => api.post<unknown>(`${venue(id)}/photos`, { photo_url: path }),
  setCover: (id: number, photoId: number) => api.post<unknown>(`${venue(id)}/photos/${photoId}/cover`),
  deletePhoto: (id: number, photoId: number) => api.delete<unknown>(`${venue(id)}/photos/${photoId}`),
  reorderPhotos: (id: number, ids: number[]) => api.put<unknown>(`${venue(id)}/photos/order`, { photo_ids: ids }),
};

export const globalCategoriesApi = {
  list: () => api.get<GlobalCategory[]>('/catalog/global-categories'),
};

// ── Booking ─────────────────────────────────────────────────

export type AppointmentsQuery = {
  status?: AppointmentStatus;
  date?: string;
  date_from?: string;
  date_to?: string;
  awaiting_outcome?: boolean;
};

export const bookingApi = {
  list: (venueId: number, q: AppointmentsQuery) =>
    api.get<Appointment[]>('/booking/all', { venue_id: venueId, paginate: 0, ...q }),
  get: (id: number) => api.get<Appointment>(`/booking/${id}`),
  setStatus: (
    id: number,
    body: { status: AppointmentStatus; cancelled_by?: string; payment_method?: string; reason?: string },
  ) => api.patch<Appointment>(`/booking/${id}/status`, body),
  charges: (id: number) => api.get<Charge[]>(`/booking/${id}/charges`),
  settle: (id: number, chargeId: number, method: string) =>
    api.post<Charge>(`/booking/${id}/charges/${chargeId}/settle`, { payment_method: method }),
  refund: (id: number, chargeId: number, amount: number, note?: string) =>
    api.post<Charge>(`/booking/${id}/charges/${chargeId}/refund`, { amount, note }),
  checkout: (id: number) => api.get<Checkout>(`/booking/${id}/checkout`),
  doCheckout: (id: number, method: 'card' | 'cash', due: number) =>
    api.post<Checkout>(`/booking/${id}/checkout`, { method, due }),
  cancelCheckout: (id: number) => api.post<Checkout>(`/booking/${id}/checkout/cancel`),
  rescheduleTimes: (id: number, date: string) =>
    api.get<{ date: string; staff_id: number; duration_minutes: number; times: string[] }>(
      `/booking/${id}/reschedule/times`,
      { date },
    ),
  reschedule: (id: number, startAt: string, note?: string) =>
    api.post<Appointment>(`/booking/${id}/reschedule`, { start_at: startAt, note }),
  withdrawReschedule: (id: number) => api.delete<Appointment>(`/booking/${id}/reschedule`),
};

// ── Catalog ─────────────────────────────────────────────────

export const catalogApi = {
  services: (venueId: number) => api.get<Service[]>(`/catalog/services-by-venue/${venueId}`),
  service: (id: number) => api.get<Service>(`/catalog/services/${id}`),
  createService: (body: ServicePayload) => api.post<Service>('/catalog/services', body),
  updateService: (id: number, body: Partial<ServicePayload>) => api.put<Service>(`/catalog/services/${id}`, body),
  deleteService: (id: number) => api.delete<{ deleted: boolean; archived: boolean }>(`/catalog/services/${id}`),
  categories: (venueId: number) => api.get<ServiceCategory[]>('/catalog/categories', { venue_id: venueId }),
  createCategory: (body: { venue_id: number; name: string; sort_order?: number; global_service_category_id?: number }) =>
    api.post<ServiceCategory>('/catalog/categories', body),
  updateCategory: (id: number, body: { name?: string; sort_order?: number; global_service_category_id?: number | null }) =>
    api.put<ServiceCategory>(`/catalog/categories/${id}`, body),
};

// ── Workforce ───────────────────────────────────────────────

export type StaffPayload = {
  venue_id?: number;
  first_name?: string;
  last_name?: string;
  title?: string | null;
  bio?: string | null;
  email?: string | null;
  phone?: string;
  phone_verification_id?: string;
  photo_url?: string | null;
  employment_type?: string | null;
  is_active?: boolean;
  service_ids?: number[];
  /** Bir neçə filiala birdən (yalnız sahib, S2). */
  branch_venue_ids?: number[];
};

export const staffApi = {
  list: (venueId: number) => api.get<Staff[]>(`/workforce/staff/by-venue/${venueId}`),
  get: (id: number) => api.get<Staff>(`/workforce/staff/${id}`),
  me: (venueId: number) => api.get<Staff>('/workforce/staff/me', { venue_id: venueId }),
  performance: (venueId: number, q: { period?: StatsPeriod; from?: string; to?: string }) =>
    api.get<StaffPerformance[]>('/workforce/staff/performance', { venue_id: venueId, ...q }),
  lookup: (venueId: number, phone: string) =>
    api.get<PhoneLookup>('/workforce/staff/verify/lookup', { venue_id: venueId, phone }),
  verifyStart: (venueId: number, phone: string) =>
    api.post<{ verification_id: string; phone?: string; resend_available_in?: number; expires_in?: number }>(
      '/workforce/staff/verify/start',
      { venue_id: venueId, phone },
    ),
  verifyConfirm: (verificationId: string, code: string) =>
    api.post<{ verification_id: string; verified?: boolean; phone?: string }>('/workforce/staff/verify/confirm', {
      verification_id: verificationId,
      code,
    }),
  create: (body: StaffPayload) => api.post<Staff>('/workforce/staff', body),
  update: (id: number, body: StaffPayload) => api.put<Staff>(`/workforce/staff/${id}`, body),
  remove: (id: number) => api.delete<unknown>(`/workforce/staff/${id}`),
  schedule: (id: number) => api.get<StaffSchedule>(`/workforce/staff/${id}/schedule`),
  saveSchedule: (id: number, days: ScheduleDay[]) =>
    api.put<StaffSchedule>(`/workforce/staff/${id}/schedule`, { days }),
  leave: (id: number, scope: 'upcoming' | 'past' | 'all' = 'upcoming') =>
    api.get<Leave[]>(`/workforce/staff/${id}/leave`, { scope }),
  addLeave: (
    id: number,
    body: {
      starts_on: string;
      ends_on: string;
      leave_type?: string;
      reason?: string;
      start_minutes?: number;
      end_minutes?: number;
    },
  ) => api.post<Leave>(`/workforce/staff/${id}/leave`, body),
  deleteLeave: (id: number, leaveId: number) => api.delete<unknown>(`/workforce/staff/${id}/leave/${leaveId}`),
  revokeAccess: (id: number) => api.delete<Staff>(`/workforce/staff/${id}/access`),
  invite: (id: number) => api.post<Staff>(`/workforce/staff/${id}/invite`),
  inviteConfirm: (id: number, code: string) => api.post<Staff>(`/workforce/staff/${id}/invite/confirm`, { code }),
  withdrawInvite: (id: number) => api.delete<Staff>(`/workforce/staff/${id}/invite`),
};

/**
 * Manual rezervlər (backend-də "blok"): sahib və `calendar.manage` istənilən
 * işçi üçün, qalan işçi yalnız özü üçün. Mobil `StaffScheduleService` blokları.
 */
export const reservationsApi = {
  list: (venueId: number, from: string, to: string) =>
    api.get<ManualReservation[]>('/workforce/blocks', { venue_id: venueId, from, to }),
  options: (venueId: number) => api.get<ReservationOptions>('/workforce/blocks/options', { venue_id: venueId }),
  create: (staffId: number, body: ManualReservationPayload) =>
    api.post<ManualReservation>(`/workforce/staff/${staffId}/blocks`, body),
  update: (staffId: number, id: number, body: ManualReservationPayload) =>
    api.put<ManualReservation>(`/workforce/staff/${staffId}/blocks/${id}`, body),
  remove: (staffId: number, id: number) => api.delete<unknown>(`/workforce/staff/${staffId}/blocks/${id}`),
};

// ── Money ───────────────────────────────────────────────────

export type PaymentsQuery = {
  status?: 'paid' | 'pending' | 'refunded';
  kind?: 'fee';
  month?: string;
  from?: string;
  to?: string;
  per_page?: number;
  page?: number;
};

export const paymentsApi = {
  list: (venueId: number, q: PaymentsQuery) => api.getPaged<Payment>(`${venue(venueId)}/payments`, q),
  summary: (venueId: number) => api.get<PaymentSummary>(`${venue(venueId)}/payments/summary`),
  monthly: (venueId: number, month?: string) =>
    api.get<PaymentMonthly>(`${venue(venueId)}/payments/monthly`, { month }),
  detail: (venueId: number, id: number) => api.get<PaymentDetail>(`${venue(venueId)}/payments/${id}`),
  commission: (venueId: number) => api.get<Commission>(`${venue(venueId)}/commission`),
};

// ── Feedback / inbox ────────────────────────────────────────

export const reviewsApi = {
  list: (venueId: number, q: { rating?: number; per_page?: number; page?: number }) =>
    api.getPaged<Review>(`${venue(venueId)}/reviews`, q),
  summary: (venueId: number) => api.get<ReviewSummary>(`${venue(venueId)}/reviews/summary`),
  report: (venueId: number, reviewId: number, body: { reason: string; note?: string }) =>
    api.post<unknown>(`${venue(venueId)}/reviews/${reviewId}/report`, body),
};

export const notificationsApi = {
  list: (venueId: number, q: { kind?: string; per_page?: number; page?: number }) =>
    api.getPaged<AppNotification>(`${venue(venueId)}/notifications`, q),
  readAll: (venueId: number) =>
    api.post<{ marked_read: number; unread: number }>(`${venue(venueId)}/notifications/read-all`),
};

// ── Onboarding / verification ───────────────────────────────

export type RegistrationPayload = {
  name: string;
  description?: string;
  address?: string;
  phone?: string;
  email?: string;
  legal_form?: string;
  latitude?: number;
  longitude?: number;
  /** Növ (S1): `beauty` | `restaurant`. Yoxdursa — gözəllik salonu, əvvəlki kimi. */
  vertical?: 'beauty' | 'restaurant';
  /** Gözəllik — ToFun kateqoriya id-ləri (sətir), restoran — mətbəx kodları. */
  categories?: string[];
  /** Filialın qısa adı: "Nərimanov". */
  branch_label?: string;
};

export const verificationApi = {
  /** Server `{ forms: [...] }` qaytarır (mobil `LegalFormService.getForms`). */
  legalForms: async () => {
    const data = await api.get<{ forms?: LegalForm[] } | LegalForm[]>('/merchant/legal-forms');
    const list = Array.isArray(data) ? data : data?.forms;
    return (Array.isArray(list) ? list : []).map((f) => ({ ...f, is_active: f.is_active ?? true, documents: f.documents ?? [] }));
  },
  register: (body: RegistrationPayload) => api.post<{ venue_id: number } & Partial<Venue>>('/merchant/registration', body),
  get: (venueId: number) => api.get<VenueVerification>(`${venue(venueId)}/verification`),
  setLegalForm: (venueId: number, code: string) =>
    api.put<VenueVerification>(`${venue(venueId)}/verification/legal-form`, { legal_form: code }),
  addDocument: (
    venueId: number,
    body: { kind: string; file_path: string; original_name: string; mime: string; size_bytes: number },
  ) => api.post<VenueDocument>(`${venue(venueId)}/documents`, body),
  deleteDocument: (venueId: number, documentId: number) => api.delete<unknown>(`${venue(venueId)}/documents/${documentId}`),
  /** Gizli sənəd yalnız bu yoldan oxunur — proxy cookie ilə gedir. */
  documentUrl: (venueId: number, documentId: number) => `/api/proxy/merchant/venue/${venueId}/documents/${documentId}/file`,
  contractUrl: (venueId: number) => `/api/proxy/merchant/venue/${venueId}/verification/contract/file`,
  acceptContract: (venueId: number) => api.post<VenueVerification>(`${venue(venueId)}/verification/contract/accept`),
  submit: (venueId: number) => api.post<VenueVerification>(`${venue(venueId)}/verification/submit`),
};

/** Mesajlaşma servisi — mobil `MessengerApi`. */
export const messengerApi = {
  conversations: async () =>
    (await messengerHttp.get<{ conversations: Conversation[] }>('/conversations', { side: 'venue' })).conversations ?? [],
  open: async (venueId: number, appointmentId?: number) =>
    (await messengerHttp.post<{ conversation_id: number }>('/conversations', {
      venue_id: venueId,
      ...(appointmentId ? { appointment_id: appointmentId } : {}),
    })).conversation_id,
  detail: (id: number) => messengerHttp.get<ConversationDetail>(`/conversations/${id}`),
  messages: (id: number, beforeId?: number, limit = 40) =>
    messengerHttp.get<{ messages: ChatMessage[]; has_more: boolean }>(`/conversations/${id}/messages`, {
      before_id: beforeId || undefined,
      limit,
    }),
  sendText: (id: number, body: string, clientId: string) =>
    messengerHttp.post<ChatMessage>(`/conversations/${id}/messages`, { type: 'text', body, client_id: clientId }),
  uploadImage: async (id: number, file: Blob, width: number, height: number) => {
    const form = new FormData();
    form.append('file', file, 'photo.jpg');
    form.append('width', String(width));
    form.append('height', String(height));
    const res = await fetch(`/api/messenger/conversations/${id}/media`, { method: 'POST', body: form, credentials: 'same-origin' });
    const json = await res.json().catch(() => null);
    if (!res.ok || !json?.success) throw new Error(json?.error?.message || 'upload failed');
    return json.data as Record<string, unknown>;
  },
  sendImage: (id: number, media: Record<string, unknown>, clientId: string, caption?: string) =>
    messengerHttp.post<ChatMessage>(`/conversations/${id}/messages`, {
      type: 'image',
      client_id: clientId,
      ...(caption ? { body: caption } : {}),
      ...media,
    }),
  markRead: (id: number, messageId: number) => messengerHttp.post<unknown>(`/conversations/${id}/read`, { message_id: messageId }),
  block: (id: number, reason = '') => messengerHttp.post<unknown>(`/conversations/${id}/block`, { reason }),
  unblock: (id: number) => messengerHttp.delete<unknown>(`/conversations/${id}/block`),
  /** `cid/name` → BFF üzərindən (şəkillər şəxsidir, token lazımdır). */
  mediaUrl: (path: string) => {
    const slash = path.indexOf('/');
    return slash > 0 ? `/api/messenger/conversations/${path.slice(0, slash)}/media/${path.slice(slash + 1)}` : '';
  },
  /** Şikayət biznes API-yə gedir — ToFun-un moderasiya növbəsinə. */
  report: (venueId: number, conversationId: number, reason: string, note?: string) =>
    api.post<unknown>(`${venue(venueId)}/conversations/${conversationId}/report`, {
      reason,
      ...(note?.trim() ? { note: note.trim() } : {}),
    }),
};

export const rolesApi = {
  list: (venueId: number) => api.get<VenueRoles>(`${venue(venueId)}/roles`),
  save: (venueId: number, roleId: number, permissions: VenuePermission[]) =>
    api.put<VenueRoles>(`${venue(venueId)}/roles/${roleId}`, { permissions }),
};

export type PlatformFeatures = {
  venue_id: number | null;
  features: Record<string, boolean>;
  limits: Record<string, number>;
};

export const platformApi = {
  features: (venueId?: number) => api.get<PlatformFeatures>('/platform/features', venueId ? { venue_id: venueId } : undefined),
};

export const legalApi = {
  document: (slug: string, locale: string) =>
    api.get<{ slug: string; locale: string; title: string; version: string; body_html: string }>(`/legal/documents/${slug}`, { locale }),
};

/** Mobil `BusinessAgreement.all` — dörd sənəd, eyni sıra. */
export const AGREEMENTS = [
  { slug: 'business_agreement', label: 'agreementBusiness' },
  { slug: 'terms_of_service', label: 'agreementTerms' },
  { slug: 'commission_terms', label: 'agreementCommission' },
  { slug: 'privacy_policy', label: 'agreementPrivacy' },
] as const;

export const settingsApi = {
  get: () => api.get<PlatformSettings>('/common/get-settings'),
};

// ── Invite & Earn ───────────────────────────────────────────

const referral = (id: number) => `/referral/venue/${id}`;

export const referralApi = {
  lookup: (code: string) => api.get<{ code: string; venue_name: string }>(`/referral/codes/${encodeURIComponent(code)}`),
  rules: () => api.get<ReferralRules>('/referral/rules'),
  hub: (venueId: number) => api.get<ReferralHub>(`${referral(venueId)}/hub`),
  referrals: (venueId: number, q: { program: 'business' | 'client'; filter?: string; per_page?: number; page?: number }) =>
    api.getPaged<ReferralItem>(`${referral(venueId)}/referrals`, q),
  counts: (venueId: number) => api.get<ReferralCounts>(`${referral(venueId)}/referrals/counts`),
  claim: (venueId: number, code: string, source: 'link' | 'code' | 'sms' | 'qr' = 'code') =>
    api.post<{ status: string; invited_by: string }>(`${referral(venueId)}/claim`, { code, source }),
  sendSms: (venueId: number, phone: string) => api.post<{ sent: boolean; phone: string }>(`${referral(venueId)}/invites/sms`, { phone }),
  banner: (venueId: number) => api.get<{ show: boolean; reason?: string }>(`${referral(venueId)}/banner`),
  dismissBanner: (venueId: number) => api.post<{ show: boolean }>(`${referral(venueId)}/banner/dismiss`),
  wallet: (venueId: number) => api.get<Wallet>(`${referral(venueId)}/wallet`),
  history: (venueId: number, q: { per_page?: number; page?: number }) => api.getPaged<WalletEntry>(`${referral(venueId)}/wallet/history`, q),
  savePayout: (venueId: number, body: { iban: string; bank_name?: string; holder?: string }) =>
    api.put<Wallet['payout_account']>(`${referral(venueId)}/wallet/payout-account`, body),
  withdraw: (venueId: number, amount?: number) => api.post<Wallet>(`${referral(venueId)}/wallet/withdrawals`, amount ? { amount } : {}),
  cancelWithdrawal: (venueId: number, id: number) => api.post<Wallet>(`${referral(venueId)}/wallet/withdrawals/${id}/cancel`),
};
