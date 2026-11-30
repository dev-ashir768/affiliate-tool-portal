import type { ReactNode } from "react";
import { cn } from "cn";
import { Card } from "@/components/ui/card";
import { Sparkline } from "@/components/layout/sparkline";

/** KPI tile: label, big value, optional hint/footer. Same look on every page. */
export function StatCard({
  label,
  value,
  hint,
  sparkline,
  children,
  className,
}: {
  label: ReactNode;
  value: ReactNode;
  hint?: ReactNode;
  sparkline?: number[];
  children?: ReactNode;
  className?: string;
}) {
  return (
    <Card className={cn("gap-1 px-4 py-4", className)}>
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
          {label}
        </p>
        {sparkline && sparkline.length > 1 ? (
          <Sparkline values={sparkline} />
        ) : null}
      </div>
      <p className="text-2xl font-semibold tracking-tight tabular-nums">
        {value}
      </p>
      {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
      {children ? <div className="mt-2 text-sm">{children}</div> : null}
    </Card>
  );
}
