"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  CheckIcon,
  ChevronsUpDownIcon,
  CreditCardIcon,
  LogOutIcon,
  PackageIcon,
  ScrollTextIcon,
  SettingsIcon,
  ShoppingCartIcon,
  SparklesIcon,
  StoreIcon,
  UsersIcon,
} from "lucide-react";
import { cn } from "cn";
import { useRouter } from "nextjs-toploader/app";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useActiveShop } from "@/hooks/use-active-shop";
import { useMe } from "@/hooks/use-me";

type AccountLink = {
  href: string;
  label: string;
  icon: ReactNode;
  roles?: Array<"OWNER" | "ADMIN" | "MEMBER">;
};

const ACCOUNT_LINKS: AccountLink[] = [
  { href: "/shops", label: "Shops", icon: <StoreIcon className="size-4" /> },
  {
    href: "/discover?tab=lists",
    label: "Creator lists",
    icon: <SparklesIcon className="size-4" />,
  },
  {
    href: "/products",
    label: "Products",
    icon: <PackageIcon className="size-4" />,
  },
  {
    href: "/orders",
    label: "Orders",
    icon: <ShoppingCartIcon className="size-4" />,
    roles: ["OWNER", "ADMIN"],
  },
  {
    href: "/team",
    label: "Team",
    icon: <UsersIcon className="size-4" />,
    roles: ["OWNER", "ADMIN"],
  },
  {
    href: "/billing",
    label: "Billing",
    icon: <CreditCardIcon className="size-4" />,
    roles: ["OWNER", "ADMIN"],
  },
  {
    href: "/settings",
    label: "Settings",
    icon: <SettingsIcon className="size-4" />,
  },
  {
    href: "/activity",
    label: "Activity",
    icon: <ScrollTextIcon className="size-4" />,
    roles: ["OWNER", "ADMIN"],
  },
];

function shopLabel(shop: {
  displayName: string | null;
  region: string;
  status: string;
}) {
  return shop.displayName?.trim() || `${shop.region} shop`;
}

export function SidebarAccountFooter({
  collapsed = false,
  onNavigate,
}: {
  collapsed?: boolean;
  onNavigate?: () => void;
}) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { data: me } = useMe();
  const {
    orgRole,
    shops,
    activeShop,
    activeShopId,
    setActiveShop,
    isLoading: shopsLoading,
  } = useActiveShop();

  const orgName =
    me?.memberships.find((m) => m.organization.id === me.currentOrganizationId)
      ?.organization.name ?? "Account";

  const links = ACCOUNT_LINKS.filter((link) => {
    if (!link.roles) return true;
    return orgRole ? link.roles.includes(orgRole) : false;
  });

  async function handleLogout() {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } finally {
      queryClient.removeQueries({ queryKey: ["auth", "me"] });
      window.location.replace("/login");
    }
  }

  function go(href: string) {
    onNavigate?.();
    router.push(href);
  }

  return (
    <div className="mt-auto shrink-0 space-y-1 border-t border-sidebar-border px-2 py-2">
      <DropdownMenu>
        <DropdownMenuTrigger
          className={cn(
            "flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm text-sidebar-foreground outline-none transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus-visible:ring-2 focus-visible:ring-sidebar-ring",
            collapsed && "justify-center px-0",
          )}
          aria-label={
            activeShop
              ? `Active shop: ${shopLabel(activeShop)}`
              : "Switch shop"
          }
          disabled={shopsLoading || shops.length === 0}
        >
          <StoreIcon className="size-4 shrink-0" />
          {!collapsed ? (
            <>
              <span className="min-w-0 flex-1 truncate font-medium">
                {activeShop
                  ? shopLabel(activeShop)
                  : shopsLoading
                    ? "Loading shops…"
                    : "No shops"}
              </span>
              <ChevronsUpDownIcon className="size-3.5 shrink-0 opacity-60" />
            </>
          ) : null}
        </DropdownMenuTrigger>
        <DropdownMenuContent side="top" align="start" className="min-w-56">
          <DropdownMenuLabel>Active shop</DropdownMenuLabel>
          {shops.length === 0 ? (
            <DropdownMenuItem
              className="cursor-pointer"
              onClick={() => go("/shops")}
            >
              Connect a shop
            </DropdownMenuItem>
          ) : (
            shops.map((shop) => (
              <DropdownMenuItem
                key={shop.id}
                className="cursor-pointer"
                onClick={() => {
                  setActiveShop(shop.id);
                  onNavigate?.();
                }}
              >
                <span className="min-w-0 flex-1 truncate">
                  {shopLabel(shop)}
                </span>
                <span className="text-xs text-muted-foreground">
                  {shop.status}
                </span>
                {shop.id === activeShopId ? (
                  <CheckIcon className="size-4 shrink-0" />
                ) : null}
              </DropdownMenuItem>
            ))
          )}
          <DropdownMenuSeparator />
          <DropdownMenuItem
            className="cursor-pointer"
            onClick={() => go("/shops")}
          >
            <StoreIcon className="size-4" />
            Manage shops
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <DropdownMenu>
        <DropdownMenuTrigger
          className={cn(
            "flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm text-sidebar-foreground outline-none transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus-visible:ring-2 focus-visible:ring-sidebar-ring",
            collapsed && "justify-center px-0",
          )}
          aria-label="Account menu"
        >
          <SettingsIcon className="size-4 shrink-0" />
          {!collapsed ? (
            <>
              <span className="min-w-0 flex-1 truncate">{orgName}</span>
              <ChevronsUpDownIcon className="size-3.5 shrink-0 opacity-60" />
            </>
          ) : null}
        </DropdownMenuTrigger>
        <DropdownMenuContent side="top" align="start" className="min-w-56">
          <DropdownMenuLabel>Account</DropdownMenuLabel>
          {links.map((link) => (
            <DropdownMenuItem
              key={link.href}
              className="cursor-pointer"
              onClick={() => go(link.href)}
            >
              {link.icon}
              {link.label}
            </DropdownMenuItem>
          ))}
          <DropdownMenuSeparator />
          <DropdownMenuItem
            className="cursor-pointer"
            onClick={() => {
              void handleLogout();
            }}
          >
            <LogOutIcon className="size-4" />
            Logout
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <Link href="/settings" className="sr-only">
        Settings
      </Link>
    </div>
  );
}
