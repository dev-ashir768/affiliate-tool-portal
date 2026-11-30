"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";

type ActiveShopState = {
  /** shopId keyed by organizationId */
  byOrg: Record<string, string>;
  setActiveShopId: (organizationId: string, shopId: string | null) => void;
  getActiveShopId: (organizationId: string | null | undefined) => string | null;
};

export const useActiveShopStore = create<ActiveShopState>()(
  persist(
    (set, get) => ({
      byOrg: {},
      setActiveShopId: (organizationId, shopId) =>
        set((state) => {
          const next = { ...state.byOrg };
          if (!shopId) {
            delete next[organizationId];
          } else {
            next[organizationId] = shopId;
          }
          return { byOrg: next };
        }),
      getActiveShopId: (organizationId) => {
        if (!organizationId) return null;
        return get().byOrg[organizationId] ?? null;
      },
    }),
    { name: "affimatic-active-shop", version: 1 },
  ),
);
