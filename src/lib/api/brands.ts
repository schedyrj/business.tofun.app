/**
 * HESAB → MƏKAN → FİLİAL (tofun_business_backend/docs/platform-v2-plan.md).
 *
 *   /merchant/brands                    məkanlar (gözəllik salonu, restoran…), filiallar içində
 *   /merchant/brands/{id}/categories    kateqoriyalar açarları ilə
 *   /merchant/brands/{id}/branches      filial əlavə et / dəyiş
 *   /merchant/brands/{id}/people        bütün filialların işçiləri — hər adam bir dəfə
 *   /merchant/brands/{id}/services      bir xidmət bir neçə filialda
 *   /merchant/places/…                  ünvan axtarışı (Google açarı serverdədir)
 *
 * Yalnız sahib. Filial adi məkandır (`merchant.venue`) — ünvanı, saatları,
 * rezervləri öz səhifələrindədir.
 */
import { api } from './client';

export type BrandKind = 'beauty' | 'restaurant';

export type BrandKindInfo = {
  code: BrandKind;
  is_open: boolean;
  categories: { code: string; name: string | null }[];
  max_categories: number | null;
};

export type BrandBranch = {
  venue_id: number;
  label: string | null;
  name: string | null;
  address: string | null;
  latitude: number | null;
  longitude: number | null;
  phone: string | null;
  is_active: boolean;
  is_published: boolean;
  verification: string | null;
  staff_count: number;
};

export type Brand = {
  id: number;
  name: string;
  vertical: BrandKind;
  description: string | null;
  logo_url: string | null;
  is_active: boolean;
  categories: { code: string; is_active: boolean }[];
  branches: BrandBranch[];
};

export type BrandCategory = { code: string; name: string | null; selected: boolean; is_active: boolean };

/** Hər məkanın `brand` sahəsi (`/merchant/venue/list`). */
export type VenueBrand = {
  id: number;
  name: string;
  vertical: BrandKind;
  is_active: boolean;
  branch_label: string | null;
  branch_active: boolean;
  branch_count: number;
};

export type BranchInput = {
  label?: string | null;
  address: string;
  latitude: number;
  longitude: number;
  phone?: string | null;
  email?: string | null;
  copy_from_venue_id?: number | null;
};

export type BrandPerson = {
  person_id: number | null;
  first_name: string;
  last_name: string;
  phone: string | null;
  title: string | null;
  photo_url: string | null;
  branches: {
    venue_id: number;
    label: string | null;
    staff_id: number;
    is_active: boolean;
    access_status: string;
    has_access: boolean;
  }[];
};

export type ServiceMode = 'same' | 'per_branch';

export type BrandService = {
  id: number;
  mode: ServiceMode;
  name: string | null;
  description: string | null;
  category_name: string | null;
  global_service_category_id: number | null;
  gender: number;
  image_url: string | null;
  currency: string;
  price: number | null;
  duration_minutes: number | null;
  price_from: number | null;
  price_to: number | null;
  cancellation_fee_percent: number | null;
  no_show_fee_percent: number | null;
  branches: {
    venue_id: number;
    label: string | null;
    service_id: number;
    price: number;
    duration_minutes: number;
    is_active: boolean;
    staff_count: number;
  }[];
};

export type BrandServicePayload = {
  mode?: ServiceMode;
  name?: string;
  description?: string | null;
  category_name?: string | null;
  global_service_category_id?: number | null;
  gender?: number;
  image_url?: string | null;
  price?: number | null;
  duration_minutes?: number | null;
  branches?: { venue_id: number; price?: number | null; duration_minutes?: number | null; is_active?: boolean }[];
};

export type PlaceSuggestion = { place_id: string; name: string; address: string };
export type PlaceDetail = { place_id: string; name: string; address: string; latitude: number; longitude: number };

const B = '/merchant/brands';

export const brandApi = {
  kinds: () => api.get<BrandKindInfo[]>(`${B}/kinds`),
  list: () => api.get<Brand[]>(B),
  get: (id: number) => api.get<Brand>(`${B}/${id}`),
  create: (body: {
    vertical: BrandKind;
    name: string;
    description?: string | null;
    categories: string[];
    legal_form?: string | null;
    branch: BranchInput;
  }) => api.post<Brand>(B, body),
  update: (id: number, body: { name?: string; description?: string | null; logo_url?: string | null; is_active?: boolean }) =>
    api.put<Brand>(`${B}/${id}`, body),
  categories: (id: number) => api.get<BrandCategory[]>(`${B}/${id}/categories`),
  saveCategories: (id: number, items: { code: string; is_active: boolean }[]) =>
    api.put<BrandCategory[]>(`${B}/${id}/categories`, { items }),
  addBranch: (id: number, body: BranchInput) => api.post<Brand>(`${B}/${id}/branches`, body),
  updateBranch: (id: number, venueId: number, body: { label?: string | null; is_active?: boolean; sort?: number }) =>
    api.put<Brand>(`${B}/${id}/branches/${venueId}`, body),

  people: (id: number) => api.get<BrandPerson[]>(`${B}/${id}/people`),
  setPersonBranches: (id: number, personId: number, venueIds: number[]) =>
    api.put<BrandPerson>(`${B}/${id}/people/${personId}/branches`, { venue_ids: venueIds }),

  services: (id: number) => api.get<BrandService[]>(`${B}/${id}/services`),
  createService: (id: number, body: BrandServicePayload) => api.post<BrandService>(`${B}/${id}/services`, body),
  updateService: (id: number, serviceId: number, body: BrandServicePayload) =>
    api.put<BrandService>(`${B}/${id}/services/${serviceId}`, body),
  deleteService: (id: number, serviceId: number) =>
    api.delete<{ deleted: number; archived: number }>(`${B}/${id}/services/${serviceId}`),
};

export const placesApi = {
  suggest: (q: string, session: string) => api.get<PlaceSuggestion[]>('/merchant/places/suggest', { q, session }),
  resolve: (placeId: string, session: string) => api.get<PlaceDetail>(`/merchant/places/${placeId}`, { session }),
};
