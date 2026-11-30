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

export function HomeOverview() {
  const [dateRange, setDateRange] = useState<DateRangeValue>(() =>
    rangeFromDays(30),
  );
  const [campaignId, setCampaignId] = useState("");
  /** undefined = follow global active shop; "" = all shops; else specific shop. */
  const [shopFilterId, setShopFilterId] = useState<string | undefined>(
    undefined,
  );

  const { shops, activeShopId, isLoading: shopsLoading } = useActiveShop();
  const campaignsQuery = useCampaigns();

  const effectiveShopId =
    shopFilterId === undefined ? (activeShopId ?? "") : shopFilterId;

  const analyticsParams = useMemo(
    () => ({
      from: dateRange.from || undefined,
      to: dateRange.to || undefined,
      shopId: effectiveShopId || undefined,
      campaignId: campaignId || undefined,
    }),
    [dateRange.from, dateRange.to, effectiveShopId, campaignId],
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

  const tiles = [
    {
      label: "DMs sent",
      value: funnel?.dmsSent ?? "—",
      hint: "TikTok IM outbound in this range",
      href: "/messages",
      cta: "Open messages",
    },
    {
      label: "Target Collabs sent",
      value: funnel?.targetCollabsSent ?? "—",
      hint: "Affiliate invites SENT / PARTIAL",
      href: "/outreach",
      cta: "Launch outreach",
    },
    {
      label: "Affiliate GMV",
      value: funnel
        ? cents(analyticsQuery.data?.gmv?.shop.gmvCents ?? funnel.gmvCents)
        : "—",
      hint: `${funnel?.orders ?? 0} attributed orders`,
      href: "/home",
      cta: "View charts",
    },
    {
      label: "Sample requests",
      value: funnel?.sampleRequests ?? "—",
      hint: "Incoming sample applications",
      href: "/samples",
      cta: "Review samples",
    },
    {
      label: "Samples approved",
      value: funnel?.samplesApproved ?? "—",
      hint: "Approved / fulfilling / fulfilled",
      href: "/samples",
      cta: "Open samples",
    },
    {
      label: "Creators with units",
      value: funnel?.creatorsWithUnits ?? funnel?.active ?? "—",
      hint: `${(funnel?.affiliateUnitsSold ?? 0).toLocaleString()} affiliate units sold (CRM)`,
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
            onChange={(opt) =>
              setShopFilterId(opt?.value ? String(opt.value) : "")
            }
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
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {tiles.map((t) => (
          <StatCard key={t.label} label={t.label} value={t.value} hint={t.hint}>
            <Link href={t.href} className={linkClass}>
              {t.cta}
            </Link>
          </StatCard>
        ))}
      </div>

      {analyticsQuery.isLoading ? (
        <Skeleton className="h-72 w-full" />
      ) : analyticsQuery.data ? (
        <HomeAnalyticsCharts data={analyticsQuery.data} />
      ) : null}
    </div>
  );
}
