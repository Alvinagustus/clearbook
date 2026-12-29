import { AlertCircle, Inbox, Wallet } from "lucide-react";
import { cn } from "@/lib/utils";

interface LoadingSkeletonProps {
  rows?: number;
  className?: string;
  label?: string;
}

export function LoadingSkeleton({
  rows = 4,
  className,
  label = "Loading data",
}: LoadingSkeletonProps) {
  return (
    <div
      className={cn("space-y-3", className)}
      aria-busy="true"
      aria-label={label}
    >
      {Array.from({ length: rows }).map((_, index) => (
        <div
          key={index}
          className="skeleton-pulse rounded-[4px] border border-border-subtle bg-bg-inset p-4"
        >
          <div className="flex items-center justify-between gap-4">
            <div className="h-4 w-2/5 rounded bg-bg-elevated" />
            <div className="h-5 w-16 rounded bg-bg-elevated" />
          </div>
          <div className="mt-3 h-3 w-3/5 rounded bg-bg-elevated" />
        </div>
      ))}
    </div>
  );
}

interface EmptyStateProps {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  className?: string;
}

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-start gap-2 rounded-[4px] border border-dashed border-border-strong bg-bg-inset/60 p-6",
        className
      )}
    >
      <div className="flex items-center gap-2 text-ink-primary">
        <Inbox
          className="h-4 w-4 shrink-0 text-ink-muted"
          strokeWidth={1.75}
          aria-hidden="true"
        />
        <p className="text-sm font-semibold">{title}</p>
      </div>
      <p className="max-w-[52ch] text-sm text-ink-secondary">{description}</p>
      {actionLabel && onAction ? (
        <button
          type="button"
          onClick={onAction}
          className="press-btn hover-surface mt-2 inline-flex min-h-[38px] items-center rounded-[4px] border border-border-control bg-bg-surface px-4 text-sm font-medium text-ink-primary"
        >
          {actionLabel}
        </button>
      ) : null}
    </div>
  );
}

interface ErrorNoticeProps {
  title: string;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
  className?: string;
}

export function ErrorNotice({
  title,
  message,
  actionLabel,
  onAction,
  className,
}: ErrorNoticeProps) {
  return (
    <div
      role="alert"
      className={cn(
        "flex flex-col items-start gap-2 rounded-[4px] border border-status-danger/30 bg-status-danger-soft p-4",
        className
      )}
    >
      <div className="flex items-center gap-2 text-status-danger">
        <AlertCircle className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" />
        <p className="text-sm font-semibold">{title}</p>
      </div>
      <p className="text-sm text-ink-primary">{message}</p>
      {actionLabel && onAction ? (
        <button
          type="button"
          onClick={onAction}
          className="press-btn mt-1 inline-flex min-h-[38px] items-center rounded-[4px] border border-status-danger bg-bg-surface px-4 text-sm font-medium text-status-danger"
        >
          {actionLabel}
        </button>
      ) : null}
    </div>
  );
}

interface DisconnectedNoticeProps {
  description: string;
  onConnect: () => void;
  className?: string;
}

export function DisconnectedNotice({
  description,
  onConnect,
  className,
}: DisconnectedNoticeProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-start justify-between gap-4 border-l-2 border-brass bg-bg-inset px-5 py-4 sm:flex-row sm:items-center",
        className
      )}
    >
      <div className="flex items-start gap-3">
        <Wallet
          className="mt-0.5 h-4 w-4 shrink-0 text-ink-muted"
          strokeWidth={1.75}
          aria-hidden="true"
        />
        <div>
          <p className="text-sm font-semibold text-ink-primary">
            Wallet not connected
          </p>
          <p className="mt-0.5 text-sm text-ink-secondary">{description}</p>
        </div>
      </div>
      <button
        type="button"
        onClick={onConnect}
        className="press-btn hover-accent inline-flex min-h-[40px] shrink-0 items-center rounded-[4px] bg-accent px-5 text-sm font-semibold text-accent-ink"
      >
        Connect wallet
      </button>
    </div>
  );
}
