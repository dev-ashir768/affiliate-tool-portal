import { Suspense } from "react";
import { DiscoverPageContent } from "@/components/discover/discover-page-content";
import { Skeleton } from "@/components/ui/skeleton";
import { pageMetadata } from "@/lib/site-metadata";

export const metadata = pageMetadata({
  title: "Creator Search",
  description:
    "Search TikTok creators, manage lists, and launch outreach from one place.",
});

export default function DiscoverPage() {
  return (
    <Suspense
      fallback={
        <div className="flex flex-col gap-6">
          <Skeleton className="h-14 w-full max-w-md" />
          <Skeleton className="h-40 w-full" />
          <Skeleton className="h-80 w-full" />
        </div>
      }
    >
      <DiscoverPageContent />
    </Suspense>
  );
}
