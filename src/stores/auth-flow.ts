'use client';

import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

/** Giriş addımları arasında daşınan vəziyyət (səhifə yenilənsə də itməsin). */
type AuthFlowState = {
  phone: string | null;
  verificationId: string | null;
  resendSchedule: number[];
  maxResends: number;
  signupSessionKey: string | null;
  /** Google/Apple girişindən sonra nömrə təsdiqi bu sessiyaya bağlanır. */
  socialSessionId: string | null;
  email: string | null;
  set: (patch: Partial<Omit<AuthFlowState, 'set' | 'reset'>>) => void;
  reset: () => void;
};

const initial = {
  phone: null,
  verificationId: null,
  resendSchedule: [] as number[],
  maxResends: 3,
  signupSessionKey: null,
  socialSessionId: null,
  email: null,
};

export const useAuthFlow = create<AuthFlowState>()(
  persist(
    (set) => ({
      ...initial,
      set: (patch) => set(patch),
      reset: () => set(initial),
    }),
    { name: 'tf_auth_flow', storage: createJSONStorage(() => sessionStorage) },
  ),
);
