"use client";

import { cn } from "@/lib/utils";

/**
 * Single matching-layout skeleton for the Loans + Offer Desk view.
 * Never chains multiple skeletons or flashes an empty state while loading.
 */
export function DeskLayoutSkeleton() {
  return (
    <div
      role="status"
      aria-label="Loading loans"
      className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-start"
    >
      <div className="lg:col-span-4 flex flex-col gap-3">
        <div className="skeleton-pulse h-6 w-28 rounded bg-bg-inset" />
        <div className="border-t border-border-subtle divide-y divide-border-subtle">
          {[0, 1, 2].map((idx) => (
            <div key={idx} className="py-4 px-3 space-y-2">
              <div className="skeleton-pulse h-4 w-48 rounded bg-bg-inset" />
              <div className="skeleton-pulse h-3.5 w-28 rounded bg-bg-elevated" />
            </div>
          ))}
        </div>
      </div>

      <div className="lg:col-span-8 surface-card p-6 sm:p-8 flex flex-col gap-7">
        <div className="space-y-4 border-b border-border-subtle pb-6">
          <div className="skeleton-pulse h-7 w-64 rounded bg-bg-inset" />
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            {[0, 1, 2, 3].map((idx) => (
              <div key={idx} className="space-y-1.5">
                <div className="skeleton-pulse h-3 w-16 rounded bg-bg-elevated" />
                <div className="skeleton-pulse h-4 w-24 rounded bg-bg-inset" />
              </div>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="skeleton-pulse h-12 rounded-md bg-bg-elevated" />
          <div className="skeleton-pulse h-12 rounded-md bg-bg-elevated" />
        </div>
        <div className="space-y-3">
          <div className="skeleton-pulse h-4 w-36 rounded bg-bg-elevated" />
          <div className="grid grid-cols-5 gap-2">
            {[0, 1, 2, 3, 4].map((idx) => (
              <div key={idx} className="skeleton-pulse h-12 rounded-md bg-bg-elevated" />
            ))}
          </div>
        </div>
        <div className="skeleton-pulse h-14 w-full rounded-md bg-bg-elevated" />
        <div className="skeleton-pulse h-12 w-full rounded-md bg-bg-inset" />
      </div>
    </div>
  );
}

export function LoadingSkeleton({
  rows = 3,
  label = "Loading",
  className,
}: {
  rows?: number;
  label?: string;
  className?: string;
}) {
  return (
    <div role="status" aria-label={label} className={cn("space-y-3", className)}>
      {Array.from({ length: rows }).map((_, index) => (
        <div
          key={index}
          className="skeleton-pulse h-12 rounded-md bg-bg-elevated"
        />
      ))}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
}: {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="py-8 text-center">
      <p className="text-sm font-semibold text-ink-primary">{title}</p>
      <p className="mx-auto mt-1 max-w-md text-sm text-ink-secondary">
        {description}
      </p>
      {actionLabel && onAction ? (
        <button
          type="button"
          onClick={onAction}
          className="press-btn hover-surface mt-4 inline-flex h-9 items-center rounded-md border border-border-strong bg-bg-surface px-4 text-sm font-medium text-ink-primary"
        >
          {actionLabel}
        </button>
      ) : null}
    </div>
  );
}

export function ErrorNotice({
  title,
  message,
  actionLabel,
  onAction,
}: {
  title: string;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div
      role="alert"
      className="rounded-md bg-status-danger-soft px-4 py-3.5 text-sm text-status-danger"
    >
      <p className="font-semibold">{title}</p>
      <p className="mt-1">{message}</p>
      {actionLabel && onAction ? (
        <button
          type="button"
          onClick={onAction}
          className="press-btn mt-3 inline-flex h-8 items-center rounded-md border border-status-danger bg-bg-surface px-3 text-xs font-semibold text-status-danger"
        >
          {actionLabel}
        </button>
      ) : null}
    </div>
  );
}

export function DisconnectedNotice({
  description,
  onConnect,
}: {
  description: string;
  onConnect: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4 py-6">
      <p className="max-w-xl text-sm text-ink-secondary">{description}</p>
      <button
        type="button"
        onClick={onConnect}
        className="press-btn hover-surface inline-flex h-9 items-center rounded-md border border-border-strong bg-bg-surface px-4 text-sm font-medium text-ink-primary"
      >
        Connect wallet
      </button>
    </div>
  );
}
