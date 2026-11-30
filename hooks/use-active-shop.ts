"use client";

import { useEffect, useMemo } from "react";
import { useMe } from "@/hooks/use-me";
import { useShops } from "@/hooks/use-shops";
import { useActiveShopStore } from "@/stores/active-shop-store";
import type { Shop } from "@/types/shops";

/**
 * Global active TikTok shop for the current org.
 * Persists per-org; auto-selects first ACTIVE (else first) shop when unset/stale.
 */
export function useActiveShop() {
  const { data: me } = useMe();
  const orgId = me?.currentOrganizationId ?? null;
  const membership = me?.memberships.find(
    (m) => m.organization.id === orgId,
  );
  const orgRole = membership?.role ?? null;

  const { data, isLoading, isError } = useShops();
  const shops = useMemo(() => data?.shops ?? [], [data?.shops]);

  const storedId = useActiveShopStore((s) =>
    orgId ? (s.byOrg[orgId] ?? null) : null,
  );
  const setActiveShopId = useActiveShopStore((s) => s.setActiveShopId);

  const activeShop: Shop | null = useMemo(() => {
    if (!shops.length) return null;
    if (storedId) {
      const match = shops.find((s) => s.id === storedId);
      if (match) return match;
    }
    return (
      shops.find((s) => s.status === "ACTIVE") ?? shops[0] ?? null
    );
  }, [shops, storedId]);

  useEffect(() => {
    if (!orgId || !activeShop) return;
    if (storedId !== activeShop.id) {
      setActiveShopId(orgId, activeShop.id);
    }
  }, [orgId, activeShop, storedId, setActiveShopId]);

  function setActiveShop(shopId: string) {
    if (!orgId) return;
    setActiveShopId(orgId, shopId);
  }

  return {
    orgId,
    orgRole,
    shops,
    activeShop,
    activeShopId: activeShop?.id ?? null,
    setActiveShop,
    isLoading,
    isError,
  };
}
