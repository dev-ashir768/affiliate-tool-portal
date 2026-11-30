"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { useRouter } from "nextjs-toploader/app";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

const BILLING_SUCCESS_TOAST_ID = "billing-payment-success";

export default function BillingSuccessPage() {
  const queryClient = useQueryClient();
  const router = useRouter();
  const syncStarted = useRef(false);

  useEffect(() => {
    // Once per browser tab visit — Strict Mode + router.refresh() remount this page.
    let shouldToast = true;
    try {
      if (sessionStorage.getItem("billing:success:toasted") === "1") {
        shouldToast = false;
      } else {
        sessionStorage.setItem("billing:success:toasted", "1");
      }
    } catch {
      /* private mode / blocked storage */
    }
    if (shouldToast) {
      toast.success("Payment successful — unlocking your workspace", {
        id: BILLING_SUCCESS_TOAST_ID,
      });
    }

    if (syncStarted.current) return;
    syncStarted.current = true;

    let cancelled = false;

    async function syncSession() {
      try {
        await fetch("/api/auth/refresh", { method: "POST" });
      } catch {
        // Cookie may still refresh on next navigation via proxy.
      }
      if (cancelled) return;
      await queryClient.invalidateQueries({ queryKey: ["org", "current"] });
      await queryClient.invalidateQueries({ queryKey: ["auth", "me"] });
      router.refresh();
    }

    void syncSession();
    return () => {
      cancelled = true;
    };
  }, [queryClient, router]);

  return (
    <Card className="mx-auto max-w-lg">
      <CardHeader>
        <CardTitle>You are subscribed</CardTitle>
        <CardDescription>
          Thank you. Your trial or plan is activating. Open the dashboard once
          Stripe confirms — usually within a few seconds.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-wrap gap-2">
        <Link href="/home" className={buttonVariants()}>
          Go to dashboard
        </Link>
        <Link
          href="/billing"
          className={buttonVariants({ variant: "outline" })}
        >
          Manage billing
        </Link>
      </CardContent>
    </Card>
  );
}
