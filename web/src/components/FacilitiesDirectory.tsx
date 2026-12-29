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
      className="surface-card flex flex-col p-4 sm:p-5 min-w-0"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-border-subtle pb-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.05em] text-ink-muted">
            Credit directory
          </p>
          <h2
            id="facilities-heading"
            className="mt-0.5 font-serif text-2xl font-semibold leading-tight tracking-[-0.015em] text-ink-primary"
          >
            Facilities
          </h2>
        </div>
        <span className="font-mono text-xs num-tabular text-ink-muted">
          {filteredFacilities.length} shown
        </span>
      </div>

      {/* Filter chips */}
      <div
        role="tablist"
        aria-label="Filter credit facilities"
        className="mt-3.5 flex flex-wrap gap-1.5"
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
                "press-btn inline-flex min-h-[32px] items-center rounded-md border px-2.5 text-xs font-medium whitespace-nowrap",
                active
                  ? "border-accent bg-accent text-accent-ink font-semibold"
                  : "border-border-subtle bg-bg-inset text-ink-secondary hover-surface hover-ink"
              )}
            >
              {chip.label}
            </button>
          );
        })}
      </div>

      {/* Directory list states */}
      <div className="mt-4 flex-1">
        {uiState === "loading" ? (
          <LoadingSkeleton rows={4} label="Loading credit facilities" />
        ) : uiState === "error" ? (
          <ErrorNotice
            title="Could not load facilities"
            message={
              errorMessage ||
              "The RPC endpoint did not return facility records. Check network connection and retry."
            }
            actionLabel="Retry"
            onAction={onRetry}
          />
        ) : uiState === "empty" || filteredFacilities.length === 0 ? (
          <EmptyState
            title="No facilities match this filter"
            description="No credit notes are currently in this lifecycle state. Reset the filter to inspect the full clearinghouse book."
            actionLabel="Clear filters"
            onAction={() => onFilterChange("ALL")}
          />
        ) : (
          <ul className="space-y-2" aria-label="Credit facilities list">
            {filteredFacilities.map((facility) => {
              const selected = facility.id === selectedFacilityId;
              return (
                <li key={facility.id}>
                  <button
                    type="button"
                    onClick={() => onSelectFacility(facility.id)}
                    aria-pressed={selected}
                    className={cn(
                      "press-btn w-full rounded-lg border p-3.5 text-start transition-colors duration-150",
                      selected
                        ? "border-accent bg-accent-soft shadow-sm"
                        : "border-border-subtle bg-bg-inset/50 hover-surface hover-border-strong"
                    )}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-mono text-[0.75rem] num-tabular text-ink-muted">
                          {facility.code}
                        </p>
                        <p className="mt-0.5 text-[0.9375rem] font-semibold leading-snug text-ink-primary truncate">
                          {facility.name}
                        </p>
                      </div>
                      <FacilityStateBadge state={facility.state} />
                    </div>

                    <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-ink-secondary">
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
