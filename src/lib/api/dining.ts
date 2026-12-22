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
};

export type Slot = { starts_at: string; available: boolean };

export type Availability = {
  date: string;
  covers: number;
  area_id: number | null;
  stay_minutes: number;
  is_request: boolean;
  shifts: { name: string; starts_at: string; ends_at: string; slots: Slot[] }[];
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
};
