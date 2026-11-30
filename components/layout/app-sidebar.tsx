"use client";

import { cn } from "cn";
import { SidebarNavItem } from "@/components/layout/nav-item";
import { SidebarAccountFooter } from "@/components/layout/sidebar-account-footer";
import { useActiveShop } from "@/hooks/use-active-shop";
import { useUnreadBadgeCount } from "@/hooks/use-messages";
import type { NavItem, NavResponse } from "@/types/navigation";

function withMessagesUnreadBadge(
  sections: NavResponse["sections"],
  unreadCount: number,
): NavResponse["sections"] {
  if (unreadCount <= 0) return sections;
  const label = unreadCount > 99 ? "99+" : String(unreadCount);
  return sections.map((section) => ({
    ...section,
    items: section.items.map((item): NavItem => {
      const isMessages =
        item.href === "/messages" ||
        item.id === "messages" ||
        item.id === "creator-messages";
      if (!isMessages) return item;
      return { ...item, badge: label };
    }),
  }));
}

export function AppSidebar({
  data,
  pathname,
  isLoading,
  isError,
  onNavigate,
  collapsed = false,
  showAccountFooter = false,
  className,
}: {
  data?: NavResponse;
  pathname: string;
  isLoading: boolean;
  isError: boolean;
  onNavigate?: () => void;
  collapsed?: boolean;
  /** Merchant dashboard only — shop switcher + account/billing menu */
  showAccountFooter?: boolean;
  className?: string;
}) {
  const { activeShopId } = useActiveShop();
  const unreadQuery = useUnreadBadgeCount(
    showAccountFooter ? activeShopId : null,
  );
  const sections = data?.sections
    ? withMessagesUnreadBadge(
        data.sections,
        unreadQuery.data?.unreadCount ?? 0,
      )
    : [];

  return (
    <aside
      className={cn(
        "flex h-full shrink-0 flex-col overflow-hidden rounded-tl-2xl border-r border-sidebar-border bg-sidebar text-sidebar-foreground transition-[width] duration-200 ease-out",
        collapsed ? "w-14" : "w-60",
        className
      )}
    >
      <nav className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto px-2 py-3">
        {isLoading ? (
          <div className="space-y-2">
            {Array.from({ length: 5 }).map((_, i) => (
              <div
                key={i}
                className="h-9 animate-pulse rounded-lg bg-sidebar-accent"
              />
            ))}
          </div>
        ) : null}

        {isError && !collapsed ? (
          <p className="px-2 text-sm text-sidebar-foreground">
            Couldn&apos;t load navigation
          </p>
        ) : null}

        {sections.map((section) => (
          <div key={section.id} className="mb-1 flex flex-col gap-1.5">
            {section.label && !collapsed ? (
              <p className="px-2.5 pt-3 pb-1 text-[11px] font-semibold tracking-wide text-sidebar-foreground/70 uppercase">
                {section.label}
              </p>
            ) : null}
            {section.items.map((item) => (
              <SidebarNavItem
                key={item.id}
                item={item}
                pathname={pathname}
                onNavigate={onNavigate}
                collapsed={collapsed}
              />
            ))}
          </div>
        ))}
      </nav>

      {showAccountFooter ? (
        <SidebarAccountFooter
          collapsed={collapsed}
          onNavigate={onNavigate}
        />
      ) : null}
    </aside>
  );
}
