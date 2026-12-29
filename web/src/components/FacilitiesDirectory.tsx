"use client";

import { useState } from "react";
import { ChevronRight } from "lucide-react";
import { FacilityStateBadge } from "@/components/StatusBadge";
import { EmptyState, ErrorNotice } from "@/components/StateViews";
import { cn } from "@/lib/utils";
import type {
  FacilityFilter,
  FacilitySummary,
  UiState,
} from "@/types/clearbook";

interface FacilitiesDirectoryProps {
  facilities: readonly FacilitySummary[];
  selectedFacilityId: number | null;
  filter: FacilityFilter;
  uiState: UiState;
  errorMessage?: string;
  onFilterChange: (filter: FacilityFilter) => void;
  onSelectFacility: (facilityId: number) => void;
  onRetry?: () => void;
}

const FILTER_TABS: readonly { id: FacilityFilter; label: string }[] = [
  { id: "ALL", label: "All" },
  { id: "OPEN", label: "Open" },
  { id: "ACTIVE", label: "Active" },
  { id: "REPAID", label: "Repaid" },
];

const INITIAL_VISIBLE_COUNT = 5;

export function FacilitiesDirectory({
  facilities,
  selectedFacilityId,
  filter,
  uiState,
  errorMessage,
  onFilterChange,
  onSelectFacility,
  onRetry,
}: FacilitiesDirectoryProps) {
  const [expanded, setExpanded] = useState(false);

  const filteredFacilities = facilities.filter((loan) => {
    if (filter === "ALL") return true;
    if (filter === "OPEN") return loan.state === "OPEN";
    if (filter === "ACTIVE") {
      return loan.state === "CLEARED" || loan.state === "DRAWN";
    }
    if (filter === "REPAID") return loan.state === "REPAID";
    return true;
  });

  const visibleLoans = expanded
    ? filteredFacilities
    : filteredFacilities.slice(0, INITIAL_VISIBLE_COUNT);
  const hiddenCount = filteredFacilities.length - visibleLoans.length;

  return (
    <aside
      aria-labelledby="loans-heading"
      className="flex min-w-0 flex-col gap-3"
    >
      <div className="flex items-center justify-between gap-2">
        <h2
          id="loans-heading"
          className="font-sans text-lg font-semibold text-ink-primary"
        >
          Loans
        </h2>
      </div>

      {/* Filter tabs synced with URL */}
      <div
        role="tablist"
        aria-label="Filter loans"
        className="flex flex-wrap gap-1"
      >
        {FILTER_TABS.map((tab) => {
          const active = filter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                setExpanded(false);
                onFilterChange(tab.id);
              }}
              className={cn(
                "press-btn rounded-md px-3 py-1.5 text-xs font-medium",
                active
                  ? "bg-bg-elevated text-accent font-semibold"
                  : "text-ink-secondary hover-ink"
              )}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {uiState === "error" ? (
        <ErrorNotice
          title="Could not load loans"
          message={
            errorMessage ||
            "Unable to reach the network right now. Try again in a moment."
          }
          actionLabel="Try again"
          onAction={onRetry}
        />
      ) : filteredFacilities.length === 0 ? (
        <EmptyState
          title="No loans in this view"
          description="Try another filter to see available corporate loans."
          actionLabel={filter !== "ALL" ? "Show all loans" : undefined}
          onAction={filter !== "ALL" ? () => onFilterChange("ALL") : undefined}
        />
      ) : (
        <div className="border-t border-border-subtle divide-y divide-border-subtle">
          {visibleLoans.map((loan) => {
            const isSelected = loan.id === selectedFacilityId;
            return (
              <button
                key={loan.id}
                type="button"
                aria-pressed={isSelected}
                onClick={() => onSelectFacility(loan.id)}
                className={cn(
                  "press-btn flex w-full items-center justify-between gap-3 px-3 py-4 text-start",
                  isSelected
                    ? "bg-bg-elevated"
                    : "bg-transparent hover-surface"
                )}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="truncate text-sm font-semibold text-ink-primary">
                      {loan.name}
                    </span>
                    <FacilityStateBadge state={loan.state} />
                  </div>
                  <p className="mt-1 text-xs text-ink-secondary num-tabular">
                    {loan.tenorDays} days
                  </p>
                </div>

                {/* Visible click affordance before hover */}
                <ChevronRight
                  className={cn(
                    "h-4 w-4 shrink-0",
                    isSelected ? "text-accent" : "text-ink-muted"
                  )}
                  strokeWidth={2}
                  aria-hidden="true"
                />
              </button>
            );
          })}

          {hiddenCount > 0 ? (
            <button
              type="button"
              onClick={() => setExpanded(true)}
              className="press-btn hover-surface w-full py-3 text-center text-xs font-semibold text-accent"
            >
              Show more ({hiddenCount})
            </button>
          ) : null}
        </div>
      )}
    </aside>
  );
}
