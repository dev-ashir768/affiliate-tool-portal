"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { buttonVariants } from "@/components/ui/button";
import {
  DateRangePicker,
  rangeFromDays,
  type DateRangeValue,
} from "@/components/ui/date-range-picker";
import {
  AppReactSelect,
  stringSelectValue,
  type SelectOption,
} from "@/components/ui/react-select";
import { useMe } from "@/hooks/use-me";
import { useOrg } from "@/hooks/use-org";
import { useActiveShop } from "@/hooks/use-active-shop";
import { useCampaigns } from "@/hooks/use-creators";
import { useAnalyticsOverview } from "@/hooks/use-commerce";
import { useInviteProducts } from "@/hooks/use-invites";
import { HomeAnalyticsCharts } from "@/components/home/home-analytics-charts";
import { Field, FieldLabel } from "@/components/ui/field";

import { PageHeader } from "@/components/layout/page-header";
import { StatCard } from "@/components/layout/stat-card";

function cents(n: number) {
  return (n / 100).toLocaleString(undefined, {
    style: "currency",
    currency: "USD",
  });
}

function seriesCounts(
  rows: Array<{ date: string; count: number }> | undefined,
): number[] {
  if (!rows?.length) return [];
  return rows.map((r) => r.count);
}

function gmvSeries(
  rows: Array<{ date: string; gmvCents: number }> | undefined,
): number[] {
  if (!rows?.length) return [];
  return rows.map((r) => r.gmvCents);
}

export function HomeOverview() {
  const [dateRange, setDateRange] = useState<DateRangeValue>(() =>
    rangeFromDays(30),
  );
  const [campaignId, setCampaignId] = useState("");
  const [productId, setProductId] = useState("");
  /** undefined = follow global active shop; "" = all shops; else specific shop. */
  const [shopFilterId, setShopFilterId] = useState<string | undefined>(
    undefined,
  );

  const { shops, activeShopId, isLoading: shopsLoading } = useActiveShop();
  const campaignsQuery = useCampaigns();

  const effectiveShopId =
    shopFilterId === undefined ? (activeShopId ?? "") : shopFilterId;

  const productsQuery = useInviteProducts(effectiveShopId || null);

  const analyticsParams = useMemo(
    () => ({
      from: dateRange.from || undefined,
      to: dateRange.to || undefined,
      shopId: effectiveShopId || undefined,
      campaignId: campaignId || undefined,
      productId: productId || undefined,
    }),
    [dateRange.from, dateRange.to, effectiveShopId, campaignId, productId],
  );

  const meQuery = useMe();
  const orgQuery = useOrg();
  const analyticsQuery = useAnalyticsOverview(analyticsParams);

  const shopOptions: SelectOption[] = useMemo(
    () => [
      { value: "", label: "All shops" },
      ...shops.map((s) => ({
        value: s.id,
        label: s.displayName?.trim() || `${s.region} shop`,
      })),
    ],
    [shops],
  );

  const campaignOptions: SelectOption[] = useMemo(
    () => [
      { value: "", label: "All outreach / campaigns" },
      ...(campaignsQuery.data?.campaigns ?? []).map((c) => ({
        value: c.id,
        label: c.name,
      })),
    ],
    [campaignsQuery.data?.campaigns],
  );

  const productOptions: SelectOption[] = useMemo(
    () => [
      { value: "", label: "All products" },
      ...(productsQuery.data?.products ?? []).map((p) => ({
        value: p.id,
        label: p.title?.trim() || p.id,
      })),
    ],
    [productsQuery.data?.products],
  );

  const isLoading = meQuery.isLoading || orgQuery.isLoading || shopsLoading;

  if (isLoading) {
    return (
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <Skeleton key={i} className="h-32 w-full" />
        ))}
      </div>
    );
  }

  const me = meQuery.data;
  const org = orgQuery.data;
  const funnel = analyticsQuery.data?.funnel;
  const filteredShop = shops.find((s) => s.id === effectiveShopId);
  const shopName =
    filteredShop?.displayName?.trim() ||
    (filteredShop ? `${filteredShop.region} shop` : "All shops");

  const linkClass = buttonVariants({
    variant: "link",
    className: "h-auto px-0",
  });

  const charts = analyticsQuery.data?.charts;
  const tiles = [
    {
      label: "DMs sent",
      value: funnel?.dmsSent ?? "—",
      hint: "TikTok IM outbound in this range",
      href: "/messages",
      cta: "Open messages",
      sparkline: seriesCounts(charts?.dmsByDay),
    },
    {
      label: "Target Collabs sent",
      value: funnel?.targetCollabsSent ?? "—",
      hint: productId
        ? "Invites including selected product"
        : "Affiliate invites SENT / PARTIAL",
      href: "/outreach",
      cta: "Launch outreach",
      sparkline: seriesCounts(charts?.invitesByDay),
    },
    {
      label: "Affiliate GMV",
      value: funnel
        ? cents(analyticsQuery.data?.gmv?.shop.gmvCents ?? funnel.gmvCents)
        : "—",
      hint: `${funnel?.orders ?? 0} attributed orders`,
      href: "/orders",
      cta: "Open orders",
      sparkline: gmvSeries(charts?.gmvByDay),
    },
    {
      label: "Sample requests",
      value: funnel?.sampleRequests ?? "—",
      hint: productId
        ? "Samples for selected product"
        : "Incoming sample applications",
      href: "/samples",
      cta: "Review samples",
      sparkline: seriesCounts(charts?.samplesByDay),
    },
    {
      label: "Samples approved",
      value: funnel?.samplesApproved ?? "—",
      hint: "Approved / fulfilling / fulfilled",
      href: "/samples",
      cta: "Open samples",
      sparkline: seriesCounts(charts?.samplesApprovedByDay),
    },
    {
      label: "Creators with posts",
      value: funnel?.creatorsWithPosts ?? funnel?.creatorsWithUnits ?? "—",
      hint: `${(funnel?.affiliateUnitsSold ?? 0).toLocaleString()} units · ${funnel?.creatorsWithUnits ?? 0} with units sold`,
      href: "/discover?tab=lists",
      cta: "Open CRM",
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Dashboard"
        description={
          <>
            {shopName}
            {org ? ` · ${org.name}` : null}
            {me?.user.name ? ` · ${me.user.name.split(" ")[0]}` : null}
          </>
        }
        actions={
          <DateRangePicker
            value={dateRange}
            onChange={setDateRange}
            disabled={analyticsQuery.isFetching}
          />
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <Field>
          <FieldLabel>Shop</FieldLabel>
          <AppReactSelect
            options={shopOptions}
            value={stringSelectValue(shopOptions, effectiveShopId)}
            onChange={(opt) => {
              setShopFilterId(opt?.value ? String(opt.value) : "");
              setProductId("");
            }}
            isSearchable
            isClearable
            aria-label="Dashboard shop filter"
          />
        </Field>
        <Field>
          <FieldLabel>Campaign / outreach</FieldLabel>
          <AppReactSelect
            options={campaignOptions}
            value={stringSelectValue(campaignOptions, campaignId)}
            onChange={(opt) =>
              setCampaignId(opt?.value ? String(opt.value) : "")
            }
            isSearchable
            aria-label="Dashboard campaign filter"
          />
        </Field>
        <Field>
          <FieldLabel>Product</FieldLabel>
          <AppReactSelect
            options={productOptions}
            value={stringSelectValue(productOptions, productId)}
            onChange={(opt) =>
              setProductId(opt?.value ? String(opt.value) : "")
            }
            isSearchable
            isClearable
            isDisabled={!effectiveShopId || productOptions.length <= 1}
            aria-label="Dashboard product filter"
          />
        </Field>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {tiles.map((t) => (
          <StatCard
            key={t.label}
            label={t.label}
            value={t.value}
            hint={t.hint}
            sparkline={t.sparkline}
          >
            <Link href={t.href} className={linkClass}>
              {t.cta}
            </Link>
          </StatCard>
        ))}
      </div>

      {analyticsQuery.isLoading ? (
        <Skeleton className="h-72 w-full" />
      ) : analyticsQuery.isError ? (
        <p className="text-sm text-destructive" role="alert">
          {analyticsQuery.error instanceof Error
            ? analyticsQuery.error.message
            : "Failed to load dashboard analytics"}
        </p>
      ) : analyticsQuery.data ? (
        <div id="analytics-charts">
          <HomeAnalyticsCharts data={analyticsQuery.data} />
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">
          No analytics for this filter yet.
        </p>
      )}
    </div>
  );
}
