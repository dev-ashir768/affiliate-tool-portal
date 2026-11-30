import { Suspense } from "react";
import { OutreachPageContent } from "@/components/outreach/outreach-page-content";
import { Skeleton } from "@/components/ui/skeleton";
import { pageMetadata } from "@/lib/site-metadata";

export const metadata = pageMetadata({
  title: "Outreach",
  description:
    "Plan and send outreach to creators and follow up on affiliate conversations.",
});

export default function OutreachPage() {
  return (
    <Suspense
      fallback={
        <div className="flex flex-col gap-6">
          <Skeleton className="h-14 w-full max-w-md" />
          <Skeleton className="h-80 w-full" />
        </div>
      }
    >
      <OutreachPageContent />
    </Suspense>
  );
}
