"use client";

import { PageHeader } from "@/components/layout/PageHeader";
import { MetaAlertBanner } from "@/components/meta/MetaAlertBanner";
import { MetaFilterBar } from "@/components/meta/MetaFilterBar";
import { TierListSection } from "@/components/meta/TierListSection";
import { RotationSection } from "@/components/meta/RotationSection";
import { LoadingSkeleton } from "@/components/ui/LoadingSkeleton";
import { ErrorState } from "@/components/ui/ErrorState";
import { ShinyText } from "@/components/reactbits/ShinyText";
import { useMetaDashboard } from "@/lib/hooks/use-meta";
import { useMetaFiltersStore } from "@/lib/stores/meta-filters";
import { timeAgo } from "@/lib/utils";
import type { MetaDashboard } from "@brawliq/shared";

interface MetaDashboardClientProps {
  initialData?: MetaDashboard;
}

export function MetaDashboardClient({
  initialData,
}: MetaDashboardClientProps) {
  const { mode, rankTier, timeWindow } = useMetaFiltersStore();
  const { data, isLoading, error, refetch } = useMetaDashboard(
    { mode, rankTier, timeWindow },
    initialData
  );

  return (
    <>
      <MetaAlertBanner />

      <PageHeader
        title="Meta Dashboard"
        subtitle={
          data ? (
            `Updated ${timeAgo(data.lastUpdated)}`
          ) : (
            "Live Brawl Stars meta tracking"
          )
        }
        rightSlot={
          data && (
            <ShinyText className="text-xs font-semibold">
              {data.tierList.length} brawlers tracked
            </ShinyText>
          )
        }
      />

      <MetaFilterBar />

      {isLoading && !data && (
        <div className="mt-6">
          <LoadingSkeleton variant="card" count={12} />
        </div>
      )}

      {error && !data && (
        <div className="mt-6">
          <ErrorState
            message="Failed to load meta data. Is the API server running?"
            onRetry={() => refetch()}
          />
        </div>
      )}

      {data && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 mt-2">
          <div className="lg:col-span-2">
            <TierListSection tierList={data.tierList} />
          </div>
          <div className="lg:col-span-1">
            <div className="sticky top-20">
              <RotationSection rotation={data.currentRotation} />
            </div>
          </div>
        </div>
      )}
    </>
  );
}
