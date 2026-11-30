"use client";

import { useState, useSyncExternalStore, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { AppSidebar } from "@/components/layout/app-sidebar";
import { AppTopbar } from "@/components/layout/app-topbar";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { useNavigation } from "@/hooks/use-navigation";
import type { NavArea } from "@/types/navigation";

const LG_QUERY = "(min-width: 1024px)";

function subscribeDesktop(onChange: () => void) {
  const mql = window.matchMedia(LG_QUERY);
  mql.addEventListener("change", onChange);
  return () => mql.removeEventListener("change", onChange);
}

function getDesktopSnapshot() {
  return window.matchMedia(LG_QUERY).matches;
}

function getDesktopServerSnapshot() {
  return false;
}

export function AppShell({
  area,
  children,
  topSlot,
}: {
  area: NavArea;
  children: ReactNode;
  topSlot?: ReactNode;
}) {
  const pathname = usePathname();
  const { data, isLoading, isError } = useNavigation(area);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [desktopExpanded, setDesktopExpanded] = useState(true);
  const isDesktop = useSyncExternalStore(
    subscribeDesktop,
    getDesktopSnapshot,
    getDesktopServerSnapshot,
  );
  // Expanded → hamburger; collapsed / mobile sheet open → X
  const showCloseIcon = isDesktop ? !desktopExpanded : mobileOpen;

  function handleMenuClick() {
    if (window.matchMedia(LG_QUERY).matches) {
      setDesktopExpanded((v) => !v);
      return;
    }
    setMobileOpen((v) => !v);
  }

  return (
    <div className="flex h-svh flex-col overflow-hidden bg-topbar">
      <AppTopbar
        brand={data?.brand}
        onMenuClick={handleMenuClick}
        showCloseIcon={showCloseIcon}
      />
      {topSlot}

      <div className="flex min-h-0 flex-1">
        <div className="hidden lg:block">
          <AppSidebar
            data={data}
            pathname={pathname}
            isLoading={isLoading}
            isError={isError}
            collapsed={!desktopExpanded}
            showAccountFooter={area === "dashboard"}
          />
        </div>

        <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
          <SheetContent
            side="left"
            className="w-60 border-sidebar-border bg-sidebar p-0"
            showCloseButton={false}
          >
            <SheetTitle className="sr-only">Navigation</SheetTitle>
            <AppSidebar
              data={data}
              pathname={pathname}
              isLoading={isLoading}
              isError={isError}
              onNavigate={() => setMobileOpen(false)}
              showAccountFooter={area === "dashboard"}
              className="rounded-none border-0"
            />
          </SheetContent>
        </Sheet>

        {/* Each page renders its own title + actions; equal padding on all sides. */}
        <div className="flex min-w-0 flex-1 flex-col overflow-hidden rounded-tr-2xl bg-muted">
          <main className="min-w-0 flex-1 overflow-y-auto p-4 sm:p-6">
            {children}
          </main>
        </div>
      </div>
    </div>
  );
}
