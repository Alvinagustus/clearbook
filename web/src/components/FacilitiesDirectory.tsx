"use client";

import { FacilityStateBadge, SolvencyBadge } from "@/components/StatusBadge";
import { EmptyState, ErrorNotice, LoadingSkeleton } from "@/components/StateViews";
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

const FILTER_CHIPS: readonly { id: FacilityFilter; label: string }[] = [
  { id: "ALL", label: "All Facilities" },
  { id: "OPEN", label: "Open Book" },
  { id: "ACTIVE", label: "Cleared / Active" },
  { id: "REPAID", label: "Repaid" },
];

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
  const filteredFacilities = facilities.filter((facility) => {
    if (filter === "ALL") return true;
    if (filter === "OPEN") return facility.state === "OPEN";
    if (filter === "ACTIVE") {
      return facility.state === "CLEARED" || facility.state === "DRAWN";
    }
    if (filter === "REPAID") return facility.state === "REPAID";
    return true;
  });

  return (
    <section
      aria-labelledby="facilities-heading"
      className="flex min-w-0 flex-col"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-border-strong pb-3">
        <h2
          id="facilities-heading"
          className="font-serif text-[clamp(1.65rem,2vw,2rem)] font-semibold leading-tight tracking-[-0.02em] text-ink-primary"
        >
          Facilities
        </h2>
        <span className="font-mono text-[0.8125rem] num-tabular text-ink-muted">
          {filteredFacilities.length} shown
        </span>
      </div>

      {/* Hairline filter strip */}
      <div
        role="tablist"
        aria-label="Filter credit facilities"
        className="flex flex-wrap gap-1 border-b border-border-subtle py-2"
      >
        {FILTER_CHIPS.map((chip) => {
          const active = filter === chip.id;
          return (
            <button
              key={chip.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onFilterChange(chip.id)}
              className={cn(
                "press-btn relative inline-flex min-h-[34px] items-center rounded-[3px] px-3 text-[0.8125rem] font-medium whitespace-nowrap transition-colors",
                active
                  ? "bg-bg-surface text-ink-primary font-semibold border-b-2 border-brass"
                  : "text-ink-secondary hover-surface hover-ink border-b-2 border-transparent"
              )}
            >
              {chip.label}
            </button>
          );
        })}
      </div>

      {/* Directory list states (hairline-divided ledger rail, zero nested boxes) */}
      <div className="flex-1">
        {uiState === "loading" ? (
          <div className="pt-4">
            <LoadingSkeleton rows={4} label="Loading credit facilities" />
          </div>
        ) : uiState === "error" ? (
          <div className="pt-4">
            <ErrorNotice
              title="Could not load facilities"
              message={
                errorMessage ||
                "The RPC endpoint did not return facility records. Check network connection and retry."
              }
              actionLabel="Retry"
              onAction={onRetry}
            />
          </div>
        ) : uiState === "empty" || filteredFacilities.length === 0 ? (
          <div className="pt-4">
            <EmptyState
              title="No facilities match this filter"
              description="No credit notes are currently in this lifecycle state. Reset the filter to inspect the full clearinghouse book."
              actionLabel="Clear filters"
              onAction={() => onFilterChange("ALL")}
            />
          </div>
        ) : (
          <ul
            className="divide-y divide-border-subtle border-b border-border-subtle"
            aria-label="Credit facilities list"
          >
            {filteredFacilities.map((facility) => {
              const selected = facility.id === selectedFacilityId;
              return (
                <li key={facility.id}>
                  <button
                    type="button"
                    onClick={() => onSelectFacility(facility.id)}
                    aria-pressed={selected}
                    className={cn(
                      "press-btn w-full border-s-2 px-4 py-4 text-start transition-colors duration-150",
                      selected
                        ? "border-s-brass bg-bg-surface"
                        : "border-s-transparent hover-surface"
                    )}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-mono text-[0.8125rem] num-tabular text-ink-muted">
                          {facility.code}
                        </p>
                        <p className="mt-1 text-[0.9375rem] font-semibold leading-snug text-ink-primary truncate">
                          {facility.name}
                        </p>
                      </div>
                      <FacilityStateBadge state={facility.state} />
                    </div>

                    <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[0.8125rem] text-ink-secondary">
                      <div className="flex items-center gap-3 font-mono num-tabular">
                        <span>{facility.tenorDays}d tenor</span>
                        <span aria-hidden="true" className="text-border-strong">
                          /
                        </span>
                        <span>
                          {facility.ticketCount} / {facility.maxTickets} tickets
                        </span>
                      </div>
                      <SolvencyBadge solvency={facility.solvency} />
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
