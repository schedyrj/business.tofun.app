/**
 * Restoran modulu — biznes API-si (tofun_business_backend/docs/restaurant-module.md).
 *
 *   /platform/vertical          məkanın modulu (gözəllik / restoran)
 *   /resource/venue/{id}/...    zal: zonalar, masalar, birləşmələr, növbələr, xüsusi günlər
 *   /dining/venue/{id}/...      restoran: parametrlər, dəftər, zal planı, panel
 *
 * Vaxtlar restoranın divar saatıdır: "2026-12-28T19:00:00", ofsetsiz.
 * Həftə günü 0 = bazar … 6 = şənbə, saat — gecəyarısından dəqiqə (API-nin qaydası).
 */
import { api } from './client';

// ── Modul ───────────────────────────────────────────────────

export type VenueVertical = { code: string; engine: 'staff' | 'resource'; enabled: boolean };

export const verticalApi = {
  get: (venueId: number) =>
    api.get<{ venue_id: number | null; vertical: VenueVertical | null }>('/platform/vertical', { venue_id: venueId }),
};

// ── Zal ─────────────────────────────────────────────────────

export type UnitShape = 'round' | 'square' | 'rect' | 'bar';

export type DiningUnit = {
  id: number;
  area_id: number;
  label: string;
  kind: string;
  shape: UnitShape;
  min_capacity: number;
  max_capacity: number;
  x: number | null;
  y: number | null;
  w: number | null;
  h: number | null;
  rotation: number;
  online_bookable: boolean;
  priority: number;
};

export type DecorItem = { type: string; x: number; y: number; w: number; h: number; rotation?: number };

export type DiningArea = {
  id: number;
  name: string;
  sort: number;
  is_private: boolean;
  online_bookable: boolean;
  decor: DecorItem[];
  units: DiningUnit[];
};

export type UnitGroup = {
  id: number;
  unit_ids: number[];
  labels: (string | null)[];
  min_capacity: number;
  max_capacity: number;
  online_bookable: boolean;
};

export type Shift = {
  id?: number;
  weekday: number;
  name: string;
  start_minutes: number;
  end_minutes: number;
  last_start_minutes: number | null;
  slot_step?: number;
};

export type ShiftOverride = {
  id: number;
  day: string;
  is_closed: boolean;
  name: string | null;
  start_minutes: number | null;
  end_minutes: number | null;
  last_start_minutes: number | null;
  note: string | null;
};

export type FloorSetup = {
  areas: DiningArea[];
  groups: UnitGroup[];
  shifts: Shift[];
  overrides: ShiftOverride[];
};

export type UnitInput = Partial<Omit<DiningUnit, 'id' | 'area_id' | 'kind'>> & {
  id?: number;
  label: string;
  max_capacity: number;
};

const res = (venueId: number) => `/resource/venue/${venueId}`;

export const floorSetupApi = {
  get: (venueId: number) => api.get<FloorSetup>(`${res(venueId)}/floor`),
  createArea: (venueId: number, body: { name: string; is_private?: boolean; online_bookable?: boolean }) =>
    api.post<DiningArea>(`${res(venueId)}/areas`, body),
  updateArea: (venueId: number, id: number, body: Partial<Pick<DiningArea, 'name' | 'sort' | 'is_private' | 'online_bookable'>>) =>
    api.put<DiningArea>(`${res(venueId)}/areas/${id}`, body),
  deleteArea: (venueId: number, id: number) => api.delete<unknown>(`${res(venueId)}/areas/${id}`),
  saveLayout: (venueId: number, areaId: number, units: UnitInput[], decor?: DecorItem[]) =>
    api.put<FloorSetup>(`${res(venueId)}/areas/${areaId}/layout`, decor ? { units, decor } : { units }),
  createGroup: (venueId: number, unitIds: number[]) => api.post<UnitGroup>(`${res(venueId)}/groups`, { unit_ids: unitIds }),
  deleteGroup: (venueId: number, id: number) => api.delete<unknown>(`${res(venueId)}/groups/${id}`),
  saveShifts: (venueId: number, shifts: Shift[]) =>
    api.put<Shift[]>(`${res(venueId)}/shifts`, {
      shifts: shifts.map((s) => ({
        weekday: s.weekday,
        name: s.name,
        start_minutes: s.start_minutes,
        end_minutes: s.end_minutes,
        last_start_minutes: s.last_start_minutes,
        slot_step: s.slot_step ?? 15,
      })),
    }),
  createOverride: (
    venueId: number,
    body: { day: string; is_closed: boolean; name?: string; start_minutes?: number; end_minutes?: number; last_start_minutes?: number | null; note?: string },
  ) => api.post<ShiftOverride>(`${res(venueId)}/overrides`, body),
  deleteOverride: (venueId: number, id: number) => api.delete<unknown>(`${res(venueId)}/overrides/${id}`),
};

// ── Restoran ────────────────────────────────────────────────

export type TurnBand = { max: number | null; minutes: number };

export type DiningPolicy = {
  turn_times: TurnBand[];
  buffer_minutes: number;
  free_cancel_hours: number;
  request_threshold: number;
  request_reply_minutes: number;
  pacing_per_slot: number | null;
  grace_minutes: number;
  max_party: number;
  horizon_days: number;
  /** "Vaxt addımı": başlama saatlarının arası (10/15/20/30/60); növbələrə də tətbiq olunur. */
  slot_step?: number;
};

export type RestaurantProfile = {
  venue_id: number;
  cuisines: string[];
  features: string[];
  price_level: number | null;
  avg_check_minor: number | null;
  menu_url: string | null;
};

export type DiningSettings = {
  restaurant: RestaurantProfile;
  policy: DiningPolicy;
  catalog: { cuisines: string[]; features: string[]; occasions: string[] };
};

export type ReservationState =
  | 'request'
  | 'confirmed'
  | 'seated'
  | 'completed'
  | 'no_show'
  | 'declined'
  | 'request_expired'
  | 'cancelled_by_venue'
  | 'cancelled_by_customer';

export type Reservation = {
  id: number;
  code: string;
  state: ReservationState;
  status: string;
  starts_at: string;
  ends_at: string | null;
  covers: number;
  area: { id: number; name: string | null } | null;
  units: { id: number; label: string }[];
  customer_name: string | null;
  guest_phone: string | null;
  occasion: string | null;
  note: string | null;
  source: 'app' | 'link' | 'phone' | 'walk_in';
  is_request: boolean;
  request_expires_at: string | null;
  seated_at: string | null;
  reschedule_count: number;
  /** Xüsusi günün depoziti — restoranda alınır (köhnə serverdə yoxdur). */
  deposit?: { amount: number; paid: boolean; paid_at: string | null } | null;
};

export type Slot = { starts_at: string; available: boolean };

/** Boş vaxt yoxdursa NİYƏ (köhnə serverdə yoxdur). */
export type AvailabilityReason = 'out_of_range' | 'no_hours' | 'closed' | 'past' | 'no_tables' | 'no_fit' | 'full';

/** Həmin günün xüsusi qaydası — ad, qeyd, menyu qiyməti, depozit. */
export type DayRuleInfo = {
  names: string[];
  notes: string[];
  menu: { percent: number | null; special_prices: boolean } | null;
  deposit: { mode: DepositMode; amount: number; all_tables: boolean } | null;
};

export type Availability = {
  date: string;
  covers: number;
  area_id: number | null;
  stay_minutes: number;
  is_request: boolean;
  shifts: { name: string; starts_at: string; ends_at: string; slots: Slot[] }[];
  reason?: AvailabilityReason | null;
  day_rule?: DayRuleInfo | null;
};

export type FloorUnitState = 'free' | 'upcoming' | 'due' | 'late' | 'seated';

export type FloorUnit = {
  id: number;
  label: string;
  shape: UnitShape;
  min_capacity: number;
  max_capacity: number;
  x: number | null;
  y: number | null;
  w: number | null;
  h: number | null;
  rotation: number;
  state: FloorUnitState;
  reservation: {
    id: number;
    code: string;
    customer_name: string | null;
    covers: number;
    starts_at: string;
    is_request: boolean;
    seated_minutes: number | null;
    late_minutes: number | null;
  } | null;
};

export type Floor = {
  at: string;
  areas: { id: number; name: string; is_private: boolean; decor: DecorItem[]; occupied: number; total: number; units: FloorUnit[] }[];
};

export type DiningDashboard = {
  date: string;
  reservations: number;
  covers: number;
  seated_now: number;
  no_shows: number;
  seats: number;
  occupancy_percent: number;
  peak_at: string | null;
  requests: Reservation[];
  next_arrivals: Reservation[];
  /** S9 — bu gün növbədə olanlar (köhnə serverdə yoxdur). */
  waitlist?: number;
};

export type NewReservation = {
  source: 'phone' | 'walk_in';
  starts_at?: string;
  covers: number;
  area_id?: number | null;
  unit_ids?: number[] | null;
  /** Məcburidir — nömrə rezervin hesabını təyin edir (`+994XXXXXXXXX`). */
  guest_first_name: string;
  guest_last_name: string;
  guest_phone: string;
  occasion?: string | null;
  note?: string | null;
};

const din = (venueId: number) => `/dining/venue/${venueId}`;

export const diningApi = {
  settings: (venueId: number) => api.get<DiningSettings>(`${din(venueId)}/settings`),
  updateRestaurant: (venueId: number, body: Partial<Omit<RestaurantProfile, 'venue_id'>>) =>
    api.put<RestaurantProfile>(`${din(venueId)}/restaurant`, body),
  updatePolicy: (venueId: number, body: Partial<DiningPolicy>) => api.put<DiningPolicy>(`${din(venueId)}/policy`, body),
  availability: (venueId: number, date: string, covers: number, areaId?: number | null) =>
    api.get<Availability>(`${din(venueId)}/availability`, { date, covers, area_id: areaId ?? undefined }),
  floor: (venueId: number, at?: string) => api.get<Floor>(`${din(venueId)}/floor`, { at }),
  dashboard: (venueId: number, date?: string) => api.get<DiningDashboard>(`${din(venueId)}/dashboard`, { date }),
  list: (venueId: number, date: string, state?: string, q?: string) =>
    api.get<Reservation[]>(`${din(venueId)}/reservations`, { date, state, q }),
  create: (venueId: number, body: NewReservation) => api.post<Reservation>(`${din(venueId)}/reservations`, body),
  accept: (venueId: number, id: number) => api.post<Reservation>(`${din(venueId)}/reservations/${id}/accept`),
  decline: (venueId: number, id: number) => api.post<Reservation>(`${din(venueId)}/reservations/${id}/decline`, {}),
  seat: (venueId: number, id: number) => api.post<Reservation>(`${din(venueId)}/reservations/${id}/seat`),
  complete: (venueId: number, id: number) => api.post<Reservation>(`${din(venueId)}/reservations/${id}/complete`),
  noShow: (venueId: number, id: number) => api.post<Reservation>(`${din(venueId)}/reservations/${id}/no-show`),
  cancel: (venueId: number, id: number) => api.post<Reservation>(`${din(venueId)}/reservations/${id}/cancel`, {}),
  changeUnits: (venueId: number, id: number, unitIds: number[]) =>
    api.put<Reservation>(`${din(venueId)}/reservations/${id}/units`, { unit_ids: unitIds }),
  /** Depozit restoranda alındı / geri. */
  depositPaid: (venueId: number, id: number, paid: boolean) =>
    api.put<Reservation>(`${din(venueId)}/reservations/${id}/deposit`, { paid }),
};

// ── Xüsusi günlər: menyu qiyməti və depozit ───────────────────

export type DepositMode = 'per_person' | 'per_table';

export type DayRule = {
  id: number;
  name: string;
  note: string | null;
  is_active: boolean;
  /** 0 = bazar … 6 = şənbə. */
  weekdays: number[];
  /** `Y-m-d`. */
  dates: string[];
  valid_from: string | null;
  valid_to: string | null;
  menu_percent: number | null;
  items: { item_id: number; price: number }[];
  deposit_mode: DepositMode | null;
  deposit_amount: number | null;
  /** Boş — bütün masalar. */
  deposit_unit_ids: number[];
};

export type DayRuleInput = Omit<DayRule, 'id'>;

export const dayRuleApi = {
  list: (venueId: number) => api.get<{ rules: DayRule[] }>(`${din(venueId)}/day-rules`),
  create: (venueId: number, body: DayRuleInput) => api.post<{ rules: DayRule[] }>(`${din(venueId)}/day-rules`, body),
  update: (venueId: number, id: number, body: DayRuleInput) =>
    api.put<{ rules: DayRule[] }>(`${din(venueId)}/day-rules/${id}`, body),
  remove: (venueId: number, id: number) => api.delete<{ rules: DayRule[] }>(`${din(venueId)}/day-rules/${id}`),
};

// ── Menyu (S6) — məcburi deyil, susmaqla söndürülüb ───────────

export type MenuItem = {
  id: number;
  section_id: number;
  name: string;
  description: string | null;
  price: number | null;
  currency: string;
  photo_url: string | null;
  tags: string[];
  is_available: boolean;
  is_active: boolean;
};

export type MenuSection = {
  id: number;
  name: string;
  description: string | null;
  is_active: boolean;
  items: MenuItem[];
};

export type DiningMenu = { venue_id: number; enabled: boolean; tags: string[]; sections: MenuSection[] };

export type MenuItemPayload = {
  section_id?: number;
  name?: string;
  description?: string | null;
  price?: number | null;
  photo_url?: string | null;
  tags?: string[];
  is_available?: boolean;
  is_active?: boolean;
};

export const menuApi = {
  get: (venueId: number) => api.get<DiningMenu>(`${din(venueId)}/menu`),
  setEnabled: (venueId: number, enabled: boolean) => api.put<DiningMenu>(`${din(venueId)}/menu/settings`, { enabled }),
  addSection: (venueId: number, body: { name: string; description?: string | null }) =>
    api.post<DiningMenu>(`${din(venueId)}/menu/sections`, body),
  updateSection: (venueId: number, id: number, body: { name?: string; description?: string | null; is_active?: boolean }) =>
    api.put<DiningMenu>(`${din(venueId)}/menu/sections/${id}`, body),
  deleteSection: (venueId: number, id: number) => api.delete<DiningMenu>(`${din(venueId)}/menu/sections/${id}`),
  orderSections: (venueId: number, ids: number[]) => api.put<DiningMenu>(`${din(venueId)}/menu/sections/order`, { ids }),
  orderItems: (venueId: number, sectionId: number, ids: number[]) =>
    api.put<DiningMenu>(`${din(venueId)}/menu/sections/${sectionId}/order`, { ids }),
  addItem: (venueId: number, body: MenuItemPayload) => api.post<DiningMenu>(`${din(venueId)}/menu/items`, body),
  updateItem: (venueId: number, id: number, body: MenuItemPayload) => api.put<DiningMenu>(`${din(venueId)}/menu/items/${id}`, body),
  setAvailable: (venueId: number, id: number, available: boolean) =>
    api.patch<DiningMenu>(`${din(venueId)}/menu/items/${id}/availability`, { is_available: available }),
  deleteItem: (venueId: number, id: number) => api.delete<DiningMenu>(`${din(venueId)}/menu/items/${id}`),
  copy: (venueId: number, venueIds: number[]) => api.post<{ copied_to: number[] }>(`${din(venueId)}/menu/copy`, { venue_ids: venueIds }),
};

// ── Hesabat (S7) ────────────────────────────────────────────

export type ReportPeriod = 'day' | 'week' | 'month' | 'year';

/** Hər iki dövr üçün eyni rəqəmlər. "reservations" — dayanan rezervlər (təsdiq, oturub, tamamlandı, gəlmədi). */
export type ReportTotals = {
  reservations: number;
  guests: number;
  covers_booked: number;
  came: number;
  upcoming: number;
  requests_open: number;
  no_shows: number;
  cancelled: number;
  cancelled_by_customer: number;
  cancelled_by_venue: number;
  declined: number;
  request_expired: number;
  walk_ins: number;
  no_show_rate: number;
  cancel_rate: number;
  avg_party: number;
  avg_lead_hours: number | null;
};

export type DiningReport = {
  period: ReportPeriod;
  from: string;
  to: string;
  previous: ReportTotals & { from: string; to: string };
  totals: ReportTotals & {
    unique_guests: number;
    returning_guests: number;
    new_guests: number;
    avg_stay_minutes: number | null;
  };
  bucket: 'hour' | 'day' | 'month';
  series: { key: string; reservations: number; guests: number; no_shows: number; cancelled: number }[];
  hours: { hour: number; reservations: number; covers: number }[];
  weekdays: { weekday: number; reservations: number; covers: number }[];
  sources: { source: 'app' | 'link' | 'phone' | 'walk_in'; reservations: number; covers: number; no_shows: number }[];
  areas: { id: number; name: string; reservations: number; covers: number }[];
  tables: { id: number; label: string; reservations: number; covers: number }[];
  party_sizes: { band: string; reservations: number }[];
  occasions: { occasion: string; reservations: number }[];
  requests: { total: number; accepted: number; declined: number; expired: number; open: number };
  top_guests: { name: string | null; visits: number; covers: number }[];
  branches: { venue_id: number; name: string; is_current: boolean; reservations: number; guests: number; no_show_rate: number }[];
};

export const reportApi = {
  get: (venueId: number, period: ReportPeriod, date: string) =>
    api.get<DiningReport>(`${din(venueId)}/report`, { period, date }),
};

// ── Rəylər (S8) ─────────────────────────────────────────────

export type DiningReviewReport = { id: number; review_id: number; reason: string; status: 'pending' | 'reviewed'; reported_at: string | null };

export type DiningReview = {
  id: number;
  code: string;
  rating: number;
  food: number | null;
  service: number | null;
  ambience: number | null;
  comment: string | null;
  is_anonymous: boolean;
  author: { name: string | null; photo_url: string | null } | null;
  covers: number;
  visit_at: string;
  created_at: string | null;
  reply: string | null;
  replied_at: string | null;
  hidden: boolean;
  report: DiningReviewReport | null;
};

export type DiningReviewSummary = {
  average: number;
  count: number;
  food: number | null;
  service: number | null;
  ambience: number | null;
  unreplied: number;
  distribution: Record<string, number>;
};

export type DiningReviewPage = {
  summary: DiningReviewSummary;
  items: DiningReview[];
  meta: { page: number; per_page: number; total: number };
};

export const diningReviewApi = {
  list: (venueId: number, q: { rating?: number | null; replied?: boolean | null; page?: number }) =>
    api.get<DiningReviewPage>(`${din(venueId)}/reviews`, {
      rating: q.rating ?? undefined,
      replied: q.replied == null ? undefined : q.replied ? 1 : 0,
      page: q.page,
    }),
  reply: (venueId: number, id: number, text: string) => api.put<DiningReview>(`${din(venueId)}/reviews/${id}/reply`, { text }),
  deleteReply: (venueId: number, id: number) => api.delete<DiningReview>(`${din(venueId)}/reviews/${id}/reply`),
  report: (venueId: number, id: number, body: { reason: string; note?: string }) =>
    api.post<DiningReviewReport>(`${din(venueId)}/reviews/${id}/report`, body),
};

// ── Gözləmə siyahısı (S9) ───────────────────────────────────

export type WaitlistEntry = {
  id: number;
  kind: 'door' | 'online';
  status: 'waiting' | 'offered' | 'notified' | 'booked' | 'seated' | 'expired' | 'cancelled' | 'removed';
  name: string | null;
  phone: string | null;
  has_app: boolean;
  covers: number;
  area: { id: number; name: string } | null;
  date: string;
  time_from: string | null;
  time_to: string | null;
  quoted_minutes: number | null;
  waited_minutes: number;
  note: string | null;
  offer_starts_at: string | null;
  offered_at: string | null;
  notified_at: string | null;
  appointment_id: number | null;
  closed_reason: string | null;
  created_at: string | null;
};

export type WaitlistDay = {
  date: string;
  door: WaitlistEntry[];
  online: WaitlistEntry[];
  stats: { waiting: number; seated_today: number; removed_today: number; avg_wait_minutes: number | null };
};

export type NewDoorEntry = {
  guest_first_name: string;
  guest_last_name: string;
  guest_phone: string;
  covers: number;
  area_id?: number | null;
  quoted_minutes?: number | null;
  note?: string | null;
};

export const waitlistApi = {
  day: (venueId: number, date: string) => api.get<WaitlistDay>(`${din(venueId)}/waitlist`, { date }),
  add: (venueId: number, body: NewDoorEntry) => api.post<WaitlistEntry>(`${din(venueId)}/waitlist`, body),
  notify: (venueId: number, id: number) => api.post<WaitlistEntry>(`${din(venueId)}/waitlist/${id}/notify`),
  seat: (venueId: number, id: number, unitIds?: number[] | null) =>
    api.post<{ entry: WaitlistEntry; reservation: Reservation }>(`${din(venueId)}/waitlist/${id}/seat`, unitIds?.length ? { unit_ids: unitIds } : {}),
  remove: (venueId: number, id: number, reason: 'left' | 'no_show' | 'other') =>
    api.post<WaitlistEntry>(`${din(venueId)}/waitlist/${id}/remove`, { reason }),
};
