'use client';

import { create } from 'zustand';
import { persist } from 'zustand/middleware';

/**
 * Aktiv məkan — mobil `activeMerchantIdProvider`. Bir istifadəçi bir neçə
 * məkanı idarə edə bilər; seçim brauzerdə saxlanılır.
 */
type VenueState = {
  activeVenueId: number | null;
  setActiveVenueId: (id: number | null) => void;
};

export const useVenueStore = create<VenueState>()(
  persist(
    (set) => ({
      activeVenueId: null,
      setActiveVenueId: (id) => set({ activeVenueId: id }),
    }),
    { name: 'tf_venue' },
  ),
);
