"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import type {
  OnChangeFn,
  PaginationState,
  SortingState,
} from "@tanstack/react-table";
import { cn } from "cn";
import { DataTable } from "@/components/data-table";
import { CreatorsPageContent } from "@/components/creators/creators-page-content";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  DateRangePicker,
  rangeFromDays,
  type DateRangeValue,
} from "@/components/ui/date-range-picker";
import { Input } from "@/components/ui/input";
import {
  AppReactSelect,
  stringSelectValue,
  type SelectOption,
} from "@/components/ui/react-select";
import {
  useDiscoverySearch,
  useOrgDiscoveryJobStatuses,
  useOrgDiscoveryTikTokStatus,
  useRefreshOrgCrmCreatorMetrics,
  useSaveDiscoveryToCrm,
  useSyncOrgDiscoveryTikTok,
} from "@/hooks/use-commerce";
import {
  useBulkAddCreatorsToList,
  useCreateCreatorList,
  useCreatorLists,
} from "@/hooks/use-creators";
import { createDiscoverColumns } from "./discover-columns";
import { DiscoverJobDetailSheet } from "./discover-job-detail-sheet";
import { DiscoverJobStatusBanner } from "./discover-job-status-banner";
import { DiscoverProfileDetailSheet } from "./discover-profile-detail-sheet";
import { Field, FieldLabel } from "@/components/ui/field";
import { PageHeader } from "@/components/layout/page-header";
import { FormGrid, SectionCard } from "@/components/layout/section-card";
import {
  TIKTOK_GMV_RANGE_OPTIONS,
  TIKTOK_UNITS_SOLD_RANGE_OPTIONS,
} from "@/lib/tiktok-marketplace-filters";
import type { DiscoveryProfile } from "@/types/commerce";

type CreatorSearchTab = "search" | "lists";

const TRACKED_JOBS_KEY = "discover:trackedJobIds";
/** Legacy single-id key — migrated into the list on first read. */
const LEGACY_TRACKED_JOB_KEY = "discover:trackedJobId";
const MAX_TRACKED_JOBS = 10;

function readTrackedJobIds(): string[] {
  try {
    const raw = window.localStorage.getItem(TRACKED_JOBS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as unknown;
      if (Array.isArray(parsed)) {
        return parsed
          .filter((id): id is string => typeof id === "string" && id.length > 0)
          .slice(0, MAX_TRACKED_JOBS);
      }
    }
    const legacy = window.localStorage.getItem(LEGACY_TRACKED_JOB_KEY);
    if (legacy) {
      writeTrackedJobIds([legacy]);
      window.localStorage.removeItem(LEGACY_TRACKED_JOB_KEY);
      return [legacy];
    }
  } catch {
    /* ignore */
  }
  return [];
}

function writeTrackedJobIds(jobIds: string[]) {
  try {
    if (jobIds.length === 0) {
      window.localStorage.removeItem(TRACKED_JOBS_KEY);
      window.localStorage.removeItem(LEGACY_TRACKED_JOB_KEY);
    } else {
      window.localStorage.setItem(
        TRACKED_JOBS_KEY,
        JSON.stringify(jobIds.slice(0, MAX_TRACKED_JOBS)),
      );
    }
  } catch {
    /* ignore */
  }
}

const REGION_OPTIONS: SelectOption[] = [
  { value: "", label: "All regions" },
  { value: "US", label: "US" },
  { value: "UK", label: "UK" },
];

const SORT_OPTIONS: SelectOption[] = [
  { value: "followers", label: "Sort: followers" },
  { value: "units", label: "Sort: units sold" },
  { value: "gmv", label: "Sort: GMV" },
  { value: "updated", label: "Sort: recently updated" },
];

const GMV_BAND_OPTIONS: SelectOption[] = TIKTOK_GMV_RANGE_OPTIONS.map((o) => ({
  value: o.value,
  label: o.label,
}));

const UNITS_BAND_OPTIONS: SelectOption[] = TIKTOK_UNITS_SOLD_RANGE_OPTIONS.map(
  (o) => ({
    value: o.value,
    label: o.label,
  }),
);

function useDebouncedValue<T>(value: T, delayMs: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = window.setTimeout(() => setDebounced(value), delayMs);
    return () => window.clearTimeout(t);
  }, [value, delayMs]);
  return debounced;
}

export function DiscoverPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const tabParam = searchParams.get("tab");
  const activeTab: CreatorSearchTab =
    tabParam === "lists" ? "lists" : "search";

  function setTab(next: CreatorSearchTab) {
    const params = new URLSearchParams(searchParams.toString());
    if (next === "search") params.delete("tab");
    else params.set("tab", next);
    const qs = params.toString();
    router.replace(qs ? `/discover?${qs}` : "/discover");
  }

  const [region, setRegion] = useState("");
  const [search, setSearch] = useState("");
  const [nicheFilter, setNicheFilter] = useState("");
  const [minFollowersFilter, setMinFollowersFilter] = useState("");
  const [maxFollowersFilter, setMaxFollowersFilter] = useState("");
  const [minAvgViews, setMinAvgViews] = useState("");
  const [minVideoPosts, setMinVideoPosts] = useState("");
  const [gmvWindowDays, setGmvWindowDays] = useState<"" | "30" | "60" | "90">(
    "",
  );
  const [gmvRange, setGmvRange] = useState("");
  const [unitsSoldRange, setUnitsSoldRange] = useState("");
  const [sortBy, setSortBy] = useState<"followers" | "units" | "updated" | "gmv">(
    "followers",
  );
  const [hasEmail, setHasEmail] = useState<"" | "true" | "false">("");
  const [savedToCrm, setSavedToCrm] = useState<"" | "true" | "false">("");
  const [dateRange, setDateRange] = useState<DateRangeValue>(() =>
    rangeFromDays(30),
  );
  const [nicheKeyword, setNicheKeyword] = useState("");
  const [minFollowers, setMinFollowers] = useState("");
  const [syncAvgViews, setSyncAvgViews] = useState("");
  const [syncPostRate, setSyncPostRate] = useState<
    "" | "OK" | "GOOD" | "BETTER"
  >("");
  const [syncGmvRange, setSyncGmvRange] = useState("");
  const [syncUnitsSoldRange, setSyncUnitsSoldRange] = useState("");
  const [shopId, setShopId] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkListId, setBulkListId] = useState("");
  const [newListName, setNewListName] = useState("");
  const [detailProfile, setDetailProfile] = useState<DiscoveryProfile | null>(
    null,
  );
  const [trackedJobIds, setTrackedJobIds] = useState<string[]>(() =>
    readTrackedJobIds(),
  );
  const [selectedJobId, setSelectedJobId] = useState<string | null>(
    () => readTrackedJobIds()[0] ?? null,
  );
  const [jobSheetOpen, setJobSheetOpen] = useState(false);

  const listsQuery = useCreatorLists();
  const createList = useCreateCreatorList();
  const bulkAddToList = useBulkAddCreatorsToList();

  function trackJob(jobId: string) {
    setTrackedJobIds((prev) => {
      const next = [jobId, ...prev.filter((id) => id !== jobId)].slice(
        0,
        MAX_TRACKED_JOBS,
      );
      writeTrackedJobIds(next);
      return next;
    });
    setSelectedJobId(jobId);
  }

  function dismissJob(jobId: string) {
    setTrackedJobIds((prev) => {
      const next = prev.filter((id) => id !== jobId);
      writeTrackedJobIds(next);
      setSelectedJobId((cur) => {
        if (cur !== jobId) return cur;
        return next[0] ?? null;
      });
      return next;
    });
  }

  function clearTrackedJobs() {
    writeTrackedJobIds([]);
    setTrackedJobIds([]);
    setSelectedJobId(null);
  }

  const debouncedSearch = useDebouncedValue(search, 300);
  const debouncedNiche = useDebouncedValue(nicheFilter, 300);
  const combinedSearch = [debouncedSearch.trim(), debouncedNiche.trim()]
    .filter(Boolean)
    .join(" ");

  const filtersSignature = [
    combinedSearch,
    region,
    minFollowersFilter,
    maxFollowersFilter,
    minAvgViews,
    minVideoPosts,
    gmvWindowDays,
    gmvRange,
    unitsSoldRange,
    hasEmail,
    savedToCrm,
    sortBy,
    dateRange.from,
    dateRange.to,
  ].join("\0");
  const [appliedFiltersSignature, setAppliedFiltersSignature] =
    useState(filtersSignature);
  if (filtersSignature !== appliedFiltersSignature) {
    setAppliedFiltersSignature(filtersSignature);
    setPage(1);
  }

  const query = useDiscoverySearch({
    region: region === "US" || region === "UK" ? region : undefined,
    search: combinedSearch || undefined,
    minFollowers: minFollowersFilter ? Number(minFollowersFilter) : undefined,
    maxFollowers: maxFollowersFilter ? Number(maxFollowersFilter) : undefined,
    minAvgViews: minAvgViews
      ? Math.min(100_000, Math.max(0, Number(minAvgViews)))
      : undefined,
    minVideoPosts: minVideoPosts ? Number(minVideoPosts) : undefined,
    gmvWindowDays:
      gmvWindowDays === "30" || gmvWindowDays === "60" || gmvWindowDays === "90"
        ? Number(gmvWindowDays) as 30 | 60 | 90
        : undefined,
    gmvRange: gmvRange || undefined,
    unitsSoldRange: unitsSoldRange || undefined,
    hasEmail: hasEmail === "" ? undefined : hasEmail === "true",
    savedToCrm: savedToCrm === "" ? undefined : savedToCrm === "true",
    sortBy,
    updatedFrom: dateRange.from || undefined,
    updatedTo: dateRange.to || undefined,
    page,
    pageSize,
  });
  const tiktok = useOrgDiscoveryTikTokStatus();
  const sync = useSyncOrgDiscoveryTikTok();
  const refreshMetrics = useRefreshOrgCrmCreatorMetrics();
  const save = useSaveDiscoveryToCrm();
  const jobQueries = useOrgDiscoveryJobStatuses(trackedJobIds);
  const jobHistory = useMemo(
    () =>
      trackedJobIds.map((jobId, i) => ({
        jobId,
        job: jobQueries[i]?.data,
        isLoading: jobQueries[i]?.isLoading,
        isError: jobQueries[i]?.isError,
        error: jobQueries[i]?.error,
      })),
    [trackedJobIds, jobQueries],
  );
  const selectedJobQuery = useMemo(() => {
    if (!selectedJobId) return null;
    const idx = trackedJobIds.indexOf(selectedJobId);
    return idx >= 0 ? jobQueries[idx] : null;
  }, [selectedJobId, trackedJobIds, jobQueries]);
  const primaryJobId = useMemo(() => {
    const active = jobHistory.find(
      (h) =>
        h.job?.status === "QUEUED" ||
        h.job?.status === "RUNNING" ||
        (h.isLoading && !h.isError),
    );
    return active?.jobId ?? trackedJobIds[0] ?? null;
  }, [jobHistory, trackedJobIds]);
  const primaryJobQuery = useMemo(() => {
    if (!primaryJobId) return null;
    const idx = trackedJobIds.indexOf(primaryJobId);
    return idx >= 0 ? jobQueries[idx] : null;
  }, [primaryJobId, trackedJobIds, jobQueries]);

  const completedIdsKey = jobHistory
    .filter((h) => h.job?.status === "COMPLETED")
    .map((h) => h.jobId)
    .join(",");
  useEffect(() => {
    if (!completedIdsKey) return;
    void query.refetch();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- refresh table when a tracked job newly completes
  }, [completedIdsKey]);

  const missingIdsKey = jobHistory
    .filter((item) => {
      if (!item.isError) return false;
      const msg = item.error instanceof Error ? item.error.message : "";
      return /not found/i.test(msg);
    })
    .map((item) => item.jobId)
    .join(",");
  const [appliedMissingIdsKey, setAppliedMissingIdsKey] = useState("");
  if (missingIdsKey && missingIdsKey !== appliedMissingIdsKey) {
    setAppliedMissingIdsKey(missingIdsKey);
    const missing = missingIdsKey.split(",");
    const next = trackedJobIds.filter((id) => !missing.includes(id));
    if (next.length !== trackedJobIds.length) {
      writeTrackedJobIds(next);
      setTrackedJobIds(next);
      if (selectedJobId && missing.includes(selectedJobId)) {
        setSelectedJobId(next[0] ?? null);
      }
    }
  }
  const oauthShops = useMemo(
    () => (tiktok.data?.shops ?? []).filter((s) => s.oauthConnected),
    [tiktok.data?.shops],
  );
  const shopOptions: SelectOption[] = useMemo(
    () =>
      oauthShops.map((s) => ({
        value: s.id,
        label: `${s.displayName ?? s.externalShopId ?? s.id} (${s.region})${
          !s.hasCreatorMarketplaceScope ? " · check scope" : ""
        }`,
      })),
    [oauthShops],
  );
  const selectedShopId = shopId || shopOptions[0]?.value || "";
  const rows = useMemo(() => query.data?.data ?? [], [query.data?.data]);
  const totalCount = query.data?.meta.total ?? 0;
  const pageCount = Math.max(1, Math.ceil(totalCount / Math.max(1, pageSize)));
  const pageIds = useMemo(() => rows.map((r) => r.id), [rows]);
  const listOptions: SelectOption[] = useMemo(
    () =>
      (listsQuery.data?.lists ?? []).map((l) => ({
        value: l.id,
        label: `${l.name} · ${l.memberCount}`,
      })),
    [listsQuery.data?.lists],
  );
  const otherContentFiltersActive = Boolean(
    debouncedSearch.trim() ||
      debouncedNiche.trim() ||
      region ||
      minFollowersFilter ||
      maxFollowersFilter ||
      minAvgViews ||
      minVideoPosts ||
      gmvWindowDays ||
      gmvRange ||
      unitsSoldRange ||
      hasEmail ||
      savedToCrm,
  );
  const dateFilterActive = Boolean(dateRange.from || dateRange.to);
  const contentFiltersActive =
    otherContentFiltersActive || dateFilterActive;
  const showEmptyIndexPanel =
    query.isSuccess &&
    totalCount === 0 &&
    !contentFiltersActive &&
    oauthShops.length > 0;
  const showEmptyDateRangeMessage =
    query.isSuccess &&
    totalCount === 0 &&
    dateFilterActive &&
    !otherContentFiltersActive;

  // Keep page in range when filters shrink the result set — do not clamp while
  // rendering (that desyncs controlled table state from React page state).
  if (page > pageCount) {
    setPage(pageCount);
  }

  const pagination: PaginationState = {
    pageIndex: Math.max(0, page - 1),
    pageSize,
  };

  const sorting: SortingState = useMemo(() => {
    const id =
      sortBy === "updated"
        ? "metricsSyncedAt"
        : sortBy === "followers"
          ? "followerCount"
          : sortBy;
    return [{ id, desc: true }];
  }, [sortBy]);

  const onPaginationChange: OnChangeFn<PaginationState> = (updater) => {
    const next = typeof updater === "function" ? updater(pagination) : updater;
    if (next.pageSize !== pageSize) {
      setPageSize(next.pageSize);
      setPage(1);
      return;
    }
    const nextPage = Math.max(1, next.pageIndex + 1);
    setPage(nextPage);
  };

  const onSortingChange: OnChangeFn<SortingState> = (updater) => {
    const next = typeof updater === "function" ? updater(sorting) : updater;
    const id = next[0]?.id;
    if (id === "units" || id === "gmv") {
      setSortBy(id);
      setPage(1);
    } else if (id === "followers" || id === "followerCount") {
      setSortBy("followers");
      setPage(1);
    } else if (id === "metricsSyncedAt" || id === "updated") {
      setSortBy("updated");
      setPage(1);
    }
  };

  function toggleSelect(profileId: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(profileId)) next.delete(profileId);
      else next.add(profileId);
      return next;
    });
  }

  function toggleSelectPage(ids: string[], select: boolean) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      for (const id of ids) {
        if (select) next.add(id);
        else next.delete(id);
      }
      return next;
    });
  }

  function saveProfile(profileId: string) {
    setSavingId(profileId);
    void save
      .mutateAsync(profileId)
      .then(() => {
        toast.success("Saved to CRM");
        setDetailProfile((prev) =>
          prev?.id === profileId ? { ...prev, savedToCrm: true } : prev,
        );
      })
      .catch((err) =>
        toast.error(err instanceof Error ? err.message : "Failed"),
      )
      .finally(() => setSavingId(null));
  }

  async function ensureCrmCreatorIds(profileIds: string[]) {
    const creatorIds: string[] = [];
    for (const profileId of profileIds) {
      const creator = (await save.mutateAsync(profileId)) as { id: string };
      if (creator?.id) creatorIds.push(creator.id);
    }
    return creatorIds;
  }

  async function onBulkSave() {
    if (selectedIds.size === 0) return;
    setBulkBusy(true);
    try {
      const ids = [...selectedIds].slice(0, 100);
      await ensureCrmCreatorIds(ids);
      toast.success(`Saved ${ids.length} creator(s) to CRM`);
      void query.refetch();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Bulk save failed");
    } finally {
      setBulkBusy(false);
    }
  }

  async function onBulkAddToList() {
    if (selectedIds.size === 0) return;
    let targetListId = bulkListId;
    if (!targetListId) {
      if (!newListName.trim()) {
        toast.error("Pick a list or enter a new list name");
        return;
      }
      try {
        const list = await createList.mutateAsync({
          name: newListName.trim(),
        });
        targetListId = list.id;
        setBulkListId(list.id);
        setNewListName("");
      } catch (err) {
        toast.error(
          err instanceof Error ? err.message : "Failed to create list",
        );
        return;
      }
    }
    setBulkBusy(true);
    try {
      const creatorIds = await ensureCrmCreatorIds(
        [...selectedIds].slice(0, 200),
      );
      const result = await bulkAddToList.mutateAsync({
        listId: targetListId,
        creatorIds,
      });
      toast.success(
        `List updated: +${result.added} added, ${result.skipped} already in list`,
      );
      setSelectedIds(new Set());
      void query.refetch();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Add to list failed");
    } finally {
      setBulkBusy(false);
    }
  }

  function onStartOutreach() {
    if (selectedIds.size === 0 && !bulkListId) {
      toast.error("Select creators or a list first");
      return;
    }
    if (bulkListId && selectedIds.size === 0) {
      router.push(`/outreach?listId=${encodeURIComponent(bulkListId)}`);
      return;
    }
    void (async () => {
      setBulkBusy(true);
      try {
        const creatorIds = await ensureCrmCreatorIds(
          [...selectedIds].slice(0, 100),
        );
        const params = new URLSearchParams();
        if (bulkListId) params.set("listId", bulkListId);
        else params.set("creatorIds", creatorIds.join(","));
        router.push(`/outreach?${params.toString()}`);
      } catch (err) {
        toast.error(
          err instanceof Error ? err.message : "Could not prep outreach",
        );
      } finally {
        setBulkBusy(false);
      }
    })();
  }

  const columns = useMemo(
    () =>
      createDiscoverColumns({
        savingId,
        onOpenDetails: setDetailProfile,
        onSave: saveProfile,
        selectedIds,
        onToggleSelect: toggleSelect,
        onToggleSelectPage: toggleSelectPage,
        pageIds,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [save, savingId, selectedIds, pageIds],
  );

  const appReady = tiktok.data?.config?.appConfigured !== false;
  const busy = sync.isPending || refreshMetrics.isPending;

  async function onSync(
    inline: boolean,
    opts?: { keyword?: string | null; silentStartToast?: boolean },
  ) {
    if (!selectedShopId) {
      toast.error("Authorize a TikTok shop first (Shops page)");
      return;
    }
    if (opts?.silentStartToast) {
      toast.message("Starting first marketplace sync…");
    }
    try {
      const result = (await sync.mutateAsync({
        shopId: selectedShopId,
        maxPages: 50,
        pageSize: 20,
        keyword:
          opts && "keyword" in opts
            ? opts.keyword
            : nicheKeyword.trim() || null,
        minFollowers: minFollowers ? Number(minFollowers) : null,
        maxFollowers: maxFollowersFilter ? Number(maxFollowersFilter) : null,
        avgVideoViews: syncAvgViews
          ? Math.min(100_000, Math.max(0, Number(syncAvgViews)))
          : minAvgViews
            ? Math.min(100_000, Math.max(0, Number(minAvgViews)))
            : null,
        postRate: syncPostRate || null,
        gmvRanges: syncGmvRange ? [syncGmvRange] : null,
        unitsSoldRanges: syncUnitsSoldRange ? [syncUnitsSoldRange] : null,
        propagateCrm: true,
        sync: inline,
      })) as {
        jobId?: string;
        imported?: number;
        updated?: number;
        crmPropagated?: number;
        pages?: number;
      };
      if (result.jobId) {
        trackJob(result.jobId);
        toast.success(`Discovery sync queued (#${result.jobId})`);
      } else {
        toast.success(
          `Imported ${result.imported ?? 0}, updated ${result.updated ?? 0}, CRM ${result.crmPropagated ?? 0} (${result.pages ?? 0} pages)`,
        );
        void query.refetch();
      }
      void tiktok.refetch();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Sync failed");
    }
  }

  // One-time first sync when shared index is empty and a shop is connected.
  useEffect(() => {
    if (!tiktok.isSuccess || !query.isSuccess) return;
    if (!appReady) return;
    if (oauthShops.length === 0 || !selectedShopId) return;
    if (totalCount !== 0 || contentFiltersActive) return;
    if (sync.isPending) return;

    const key = `discover:firstSyncQueued:${selectedShopId}`;
    try {
      if (window.localStorage.getItem(key)) return;
      window.localStorage.setItem(key, "1");
    } catch {
      return;
    }

    // Defer so this effect does not synchronously cascade setState.
    const t = window.setTimeout(() => {
      void onSync(false, { keyword: null, silentStartToast: true });
    }, 0);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- intentional one-shot when index settles empty
  }, [
    tiktok.isSuccess,
    query.isSuccess,
    appReady,
    oauthShops.length,
    selectedShopId,
    totalCount,
    contentFiltersActive,
    sync.isPending,
  ]);

  async function onRefreshCrmMetrics(inline: boolean) {
    if (!selectedShopId) {
      toast.error("Authorize a TikTok shop first (Shops page)");
      return;
    }
    try {
      const result = await refreshMetrics.mutateAsync({
        shopId: selectedShopId,
        limit: 50,
        sync: inline,
      });
      if ("jobId" in result) {
        trackJob(result.jobId);
        toast.success(`CRM metrics refresh queued (#${result.jobId})`);
      } else {
        toast.success(
          `Refreshed ${result.refreshed}, skipped ${result.skipped}, failed ${result.failed}`,
        );
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Refresh failed");
    }
  }

  const emailOptions: SelectOption[] = [
    { value: "", label: "Email: any" },
    { value: "true", label: "Has email" },
    { value: "false", label: "No email" },
  ];
  const savedOptions: SelectOption[] = [
    { value: "", label: "CRM: any" },
    { value: "true", label: "Saved" },
    { value: "false", label: "Not saved" },
  ];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Creator Search"
        description="Find creators, save lists, and launch outreach from one place. Filter by followers, avg views, GMV, niche, and updated window."
      />

      <div
        className="inline-flex w-fit rounded-lg border border-border bg-background p-1"
        role="tablist"
        aria-label="Creator Search sections"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "search"}
          className={cn(
            "rounded-md px-3 py-1.5 text-sm transition-colors",
            activeTab === "search"
              ? "bg-primary text-primary-foreground"
              : "text-muted-foreground hover:text-foreground",
          )}
          onClick={() => setTab("search")}
        >
          Search
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "lists"}
          className={cn(
            "rounded-md px-3 py-1.5 text-sm transition-colors",
            activeTab === "lists"
              ? "bg-primary text-primary-foreground"
              : "text-muted-foreground hover:text-foreground",
          )}
          onClick={() => setTab("lists")}
        >
          Lists & CRM
        </button>
      </div>

      {activeTab === "lists" ? <CreatorsPageContent embedded /> : null}

      {activeTab === "search" ? (
        <>

      <SectionCard
        title="Sync from your shop"
        description={
          appReady
            ? "Search TikTok Creator Marketplace through your authorized shop and add matches to the index."
            : "TikTok Shop integration isn't enabled yet. Please contact support."
        }
        actions={
          <Link
            href="/shops"
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            Manage shops
          </Link>
        }
      >
        {oauthShops.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No authorized shop yet.{" "}
            <Link href="/shops" className="font-medium text-primary underline">
              Authorize TikTok Shop
            </Link>{" "}
            first, then sync creators by niche.
          </p>
        ) : (
          <div className="flex flex-col gap-4">
            <FormGrid columns={3} className="lg:grid-cols-4">
              <Field>
                <FieldLabel>Shop</FieldLabel>
                <AppReactSelect
                  options={shopOptions}
                  value={stringSelectValue(shopOptions, selectedShopId)}
                  onChange={(opt) =>
                    setShopId(opt?.value ? String(opt.value) : "")
                  }
                  placeholder="Shop"
                  isSearchable
                  aria-label="Shop"
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="sync-niche">Niche keyword</FieldLabel>
                <Input
                  id="sync-niche"
                  placeholder="e.g. skincare"
                  value={nicheKeyword}
                  onChange={(e) => setNicheKeyword(e.target.value)}
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="sync-min-followers">
                  Min followers
                </FieldLabel>
                <Input
                  id="sync-min-followers"
                  inputMode="numeric"
                  placeholder="Any"
                  value={minFollowers}
                  onChange={(e) => setMinFollowers(e.target.value)}
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="sync-avg-views">
                  Min avg video views
                </FieldLabel>
                <Input
                  id="sync-avg-views"
                  inputMode="numeric"
                  placeholder="0–100000 (TikTok)"
                  value={syncAvgViews}
                  onChange={(e) => setSyncAvgViews(e.target.value)}
                />
              </Field>
              <Field>
                <FieldLabel>Post rate (TikTok)</FieldLabel>
                <AppReactSelect
                  options={[
                    { value: "", label: "Any post rate" },
                    { value: "OK", label: "OK" },
                    { value: "GOOD", label: "GOOD" },
                    { value: "BETTER", label: "BETTER" },
                  ]}
                  value={stringSelectValue(
                    [
                      { value: "", label: "Any post rate" },
                      { value: "OK", label: "OK" },
                      { value: "GOOD", label: "GOOD" },
                      { value: "BETTER", label: "BETTER" },
                    ],
                    syncPostRate,
                  )}
                  onChange={(opt) => {
                    const v = opt?.value ? String(opt.value) : "";
                    setSyncPostRate(
                      v === "OK" || v === "GOOD" || v === "BETTER" ? v : "",
                    );
                  }}
                  isSearchable={false}
                  aria-label="Post rate"
                />
              </Field>
              <Field>
                <FieldLabel>GMV band (L30)</FieldLabel>
                <AppReactSelect
                  options={GMV_BAND_OPTIONS}
                  value={stringSelectValue(GMV_BAND_OPTIONS, syncGmvRange)}
                  onChange={(opt) =>
                    setSyncGmvRange(opt?.value ? String(opt.value) : "")
                  }
                  isSearchable={false}
                  aria-label="Sync GMV band"
                />
              </Field>
              <Field>
                <FieldLabel>Units sold (TikTok)</FieldLabel>
                <AppReactSelect
                  options={UNITS_BAND_OPTIONS}
                  value={stringSelectValue(
                    UNITS_BAND_OPTIONS,
                    syncUnitsSoldRange,
                  )}
                  onChange={(opt) =>
                    setSyncUnitsSoldRange(opt?.value ? String(opt.value) : "")
                  }
                  isSearchable={false}
                  aria-label="Sync units sold band"
                />
              </Field>
            </FormGrid>
            <p className="text-xs text-muted-foreground">
              Sync uses official Marketplace filters (GMV / views / post rate are
              last-30-days per TikTok). Index search below can further filter
              stored rows.
            </p>
            <div className="flex flex-wrap justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                size="lg"
                disabled={!appReady || busy}
                onClick={() => void onRefreshCrmMetrics(false)}
              >
                Refresh CRM metrics
              </Button>
              <Button
                type="button"
                variant="outline"
                size="lg"
                disabled={!appReady || busy}
                onClick={() => void onSync(true)}
              >
                Sync now
              </Button>
              <Button
                type="button"
                size="lg"
                disabled={!appReady || busy}
                onClick={() => void onSync(false)}
              >
                {sync.isPending ? "Starting…" : "Queue sync"}
              </Button>
            </div>
          </div>
        )}
      </SectionCard>

      {trackedJobIds.length > 0 ? (
        <>
          <DiscoverJobStatusBanner
            job={primaryJobQuery?.data}
            isLoading={primaryJobQuery?.isLoading}
            isError={primaryJobQuery?.isError}
            errorMessage={
              primaryJobQuery?.error instanceof Error
                ? primaryJobQuery.error.message
                : null
            }
            recentCount={trackedJobIds.length}
            onOpenDetails={() => {
              setSelectedJobId(primaryJobId);
              setJobSheetOpen(true);
            }}
            onDismiss={() => {
              if (primaryJobId) dismissJob(primaryJobId);
              else clearTrackedJobs();
            }}
          />
          <DiscoverJobDetailSheet
            job={selectedJobQuery?.data ?? null}
            open={jobSheetOpen}
            onOpenChange={setJobSheetOpen}
            history={jobHistory}
            selectedJobId={selectedJobId}
            onSelectJob={setSelectedJobId}
            canDismiss={
              selectedJobQuery?.data?.status === "COMPLETED" ||
              selectedJobQuery?.data?.status === "FAILED" ||
              Boolean(selectedJobQuery?.isError)
            }
            onDismiss={() => {
              if (!selectedJobId) {
                clearTrackedJobs();
                setJobSheetOpen(false);
                return;
              }
              const remaining = trackedJobIds.filter(
                (id) => id !== selectedJobId,
              );
              dismissJob(selectedJobId);
              if (remaining.length === 0) setJobSheetOpen(false);
            }}
          />
        </>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">
          Updated (GMV window proxy: 30 / 60 / 90 days)
        </p>
        <DateRangePicker
          value={dateRange}
          onChange={setDateRange}
          defaultValue={rangeFromDays(30)}
          ariaLabel="Last updated range"
        />
      </div>

      <SectionCard
        title="Filters"
        description={`${totalCount.toLocaleString()} matching creators · GMV / units bands match TikTok Shop Marketplace`}
      >
        <FormGrid columns={3} className="lg:grid-cols-4">
          <Field>
            <FieldLabel htmlFor="discover-search">Search</FieldLabel>
            <Input
              id="discover-search"
              placeholder="Handle, name or bio"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="discover-niche">Niche / category</FieldLabel>
            <Input
              id="discover-niche"
              placeholder="e.g. beauty, fitness"
              value={nicheFilter}
              onChange={(e) => setNicheFilter(e.target.value)}
            />
          </Field>
          <Field>
            <FieldLabel>Region</FieldLabel>
            <AppReactSelect
              options={REGION_OPTIONS}
              value={stringSelectValue(REGION_OPTIONS, region)}
              onChange={(opt) =>
                setRegion(opt?.value ? String(opt.value) : "")
              }
              isSearchable={false}
              aria-label="Region filter"
            />
          </Field>
          <Field>
            <FieldLabel>GMV band (L30)</FieldLabel>
            <AppReactSelect
              options={GMV_BAND_OPTIONS}
              value={stringSelectValue(GMV_BAND_OPTIONS, gmvRange)}
              onChange={(opt) =>
                setGmvRange(opt?.value ? String(opt.value) : "")
              }
              isSearchable={false}
              aria-label="GMV band"
            />
          </Field>
          <Field>
            <FieldLabel>Units sold (TikTok)</FieldLabel>
            <AppReactSelect
              options={UNITS_BAND_OPTIONS}
              value={stringSelectValue(UNITS_BAND_OPTIONS, unitsSoldRange)}
              onChange={(opt) =>
                setUnitsSoldRange(opt?.value ? String(opt.value) : "")
              }
              isSearchable={false}
              aria-label="Units sold band"
            />
          </Field>
          <Field>
            <FieldLabel>Email</FieldLabel>
            <AppReactSelect
              options={emailOptions}
              value={stringSelectValue(emailOptions, hasEmail)}
              onChange={(opt) =>
                setHasEmail(
                  opt?.value === "true" || opt?.value === "false"
                    ? opt.value
                    : "",
                )
              }
              isSearchable={false}
              aria-label="Email filter"
            />
          </Field>
          <Field>
            <FieldLabel>Saved to CRM</FieldLabel>
            <AppReactSelect
              options={savedOptions}
              value={stringSelectValue(savedOptions, savedToCrm)}
              onChange={(opt) =>
                setSavedToCrm(
                  opt?.value === "true" || opt?.value === "false"
                    ? opt.value
                    : "",
                )
              }
              isSearchable={false}
              aria-label="Saved to CRM filter"
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="discover-min-followers">
              Min followers
            </FieldLabel>
            <Input
              id="discover-min-followers"
              inputMode="numeric"
              placeholder="Any"
              value={minFollowersFilter}
              onChange={(e) => setMinFollowersFilter(e.target.value)}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="discover-max-followers">
              Max followers
            </FieldLabel>
            <Input
              id="discover-max-followers"
              inputMode="numeric"
              placeholder="Any"
              value={maxFollowersFilter}
              onChange={(e) => setMaxFollowersFilter(e.target.value)}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="discover-min-avg-views">
              Min avg views (index)
            </FieldLabel>
            <Input
              id="discover-min-avg-views"
              inputMode="numeric"
              placeholder="0–100000"
              value={minAvgViews}
              onChange={(e) => setMinAvgViews(e.target.value)}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="discover-min-posts">
              Min video posts (index)
            </FieldLabel>
            <Input
              id="discover-min-posts"
              inputMode="numeric"
              placeholder="Any"
              value={minVideoPosts}
              onChange={(e) => setMinVideoPosts(e.target.value)}
            />
          </Field>
          <Field>
            <FieldLabel>Metrics freshness</FieldLabel>
            <AppReactSelect
              options={[
                { value: "", label: "Any sync age" },
                { value: "30", label: "Synced in last 30 days" },
                { value: "60", label: "Synced in last 60 days" },
                { value: "90", label: "Synced in last 90 days" },
              ]}
              value={stringSelectValue(
                [
                  { value: "", label: "Any sync age" },
                  { value: "30", label: "Synced in last 30 days" },
                  { value: "60", label: "Synced in last 60 days" },
                  { value: "90", label: "Synced in last 90 days" },
                ],
                gmvWindowDays,
              )}
              onChange={(opt) => {
                const v = opt?.value ? String(opt.value) : "";
                setGmvWindowDays(
                  v === "30" || v === "60" || v === "90" ? v : "",
                );
              }}
              isSearchable={false}
              aria-label="Metrics freshness"
            />
          </Field>
          <Field>
            <FieldLabel>Sort by</FieldLabel>
            <AppReactSelect
              options={SORT_OPTIONS}
              value={stringSelectValue(SORT_OPTIONS, sortBy)}
              onChange={(opt) => {
                const v = opt?.value ? String(opt.value) : "followers";
                if (
                  v === "units" ||
                  v === "updated" ||
                  v === "followers" ||
                  v === "gmv"
                ) {
                  setSortBy(v);
                }
              }}
              isSearchable={false}
              aria-label="Sort"
            />
          </Field>
        </FormGrid>
      </SectionCard>

      {query.isError ? (
        <p className="text-sm text-destructive" role="alert">
          {query.error instanceof Error
            ? query.error.message
            : "Unable to load discovery"}
        </p>
      ) : null}

      {showEmptyDateRangeMessage ? (
        <p className="text-sm text-muted-foreground">
          No creators updated in this date range. Widen the range or choose All
          time.
        </p>
      ) : null}

      {showEmptyIndexPanel ? (
        <SectionCard
          title="Your marketplace index is empty"
          description="Run Sync now to pull creators through your shop into the shared index."
          actions={
            <Button
              type="button"
              size="sm"
              disabled={!appReady || busy}
              onClick={() => void onSync(true)}
            >
              Sync now
            </Button>
          }
        >
          <p className="text-sm text-muted-foreground">
            Discover uses a shared Creator Marketplace index. After your first
            sync (or a platform crawl), creators will show up here for every
            org.
          </p>
        </SectionCard>
      ) : null}

      {selectedIds.size > 0 ? (
        <SectionCard
          title={`${selectedIds.size} selected`}
          description="Save to CRM, add to a list, or start outreach."
          actions={
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setSelectedIds(new Set())}
            >
              Clear
            </Button>
          }
        >
          <FormGrid columns={3} className="lg:grid-cols-4">
            <Field>
              <FieldLabel>Existing list</FieldLabel>
              <AppReactSelect
                options={[{ value: "", label: "Choose list…" }, ...listOptions]}
                value={stringSelectValue(
                  [{ value: "", label: "Choose list…" }, ...listOptions],
                  bulkListId,
                )}
                onChange={(opt) =>
                  setBulkListId(opt?.value ? String(opt.value) : "")
                }
                isSearchable
                aria-label="Bulk target list"
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="bulk-new-list">Or new list name</FieldLabel>
              <Input
                id="bulk-new-list"
                placeholder="e.g. Beauty US Q1"
                value={newListName}
                onChange={(e) => setNewListName(e.target.value)}
              />
            </Field>
            <div className="flex flex-wrap items-end gap-2 sm:col-span-2">
              <Button
                type="button"
                variant="outline"
                disabled={bulkBusy}
                onClick={() => void onBulkSave()}
              >
                Save to CRM
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={bulkBusy}
                onClick={() => void onBulkAddToList()}
              >
                Add to list
              </Button>
              <Button
                type="button"
                disabled={bulkBusy}
                onClick={() => onStartOutreach()}
              >
                Start outreach
              </Button>
            </div>
          </FormGrid>
        </SectionCard>
      ) : null}

      <DataTable
        tableId="dashboard-discover"
        columns={columns}
        data={rows}
        totalCount={totalCount}
        pageCount={pageCount}
        pagination={pagination}
        onPaginationChange={onPaginationChange}
        sorting={sorting}
        onSortingChange={onSortingChange}
        search={search}
        onSearchChange={(value) => {
          if (value === search) return;
          setSearch(value);
          setPage(1);
        }}
        isLoading={query.isLoading}
        isFetching={query.isFetching}
        isError={query.isError}
        onRetry={() => void query.refetch()}
        onRefresh={() => void query.refetch()}
        enableColumnOrdering
        pageSizeOptions={[10, 20, 50, 100]}
        getRowId={(row) => row.id}
        ariaLabel="Creator search results"
      />

      <DiscoverProfileDetailSheet
        profile={detailProfile}
        open={detailProfile != null}
        onOpenChange={(open) => {
          if (!open) setDetailProfile(null);
        }}
        onSave={saveProfile}
        saving={Boolean(detailProfile && savingId === detailProfile.id)}
      />
        </>
      ) : null}
    </div>
  );
}
