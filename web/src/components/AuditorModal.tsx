"use client";

import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { isValidEvmAddress } from "@/lib/utils";

interface AuditorModalProps {
  open: boolean;
  facilityId: number | null;
  facilityName: string;
  txPending?: boolean;
  onClose: () => void;
  onGrantAccess?: (facilityId: number, auditorAddress: string) => void;
}

export function AuditorModal({
  open,
  facilityId,
  facilityName,
  txPending = false,
  onClose,
  onGrantAccess,
}: AuditorModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [auditorAddress, setAuditorAddress] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
      inputRef.current?.focus();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  const handleClose = () => {
    setError(null);
    onClose();
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!isValidEvmAddress(auditorAddress)) {
      setError("Enter a valid wallet address starting with 0x.");
      inputRef.current?.focus();
      return;
    }
    setError(null);
    if (facilityId !== null) {
      onGrantAccess?.(facilityId, auditorAddress.trim());
    }
  };

  return (
    <dialog
      ref={dialogRef}
      onClose={handleClose}
      onCancel={handleClose}
      className="clearbook-dialog"
      aria-labelledby="auditor-modal-title"
    >
      <div className="surface-popover p-6 text-ink-primary">
        <div className="flex items-start justify-between gap-4 border-b border-border-subtle pb-4">
          <h2
            id="auditor-modal-title"
            className="font-serif text-2xl font-semibold leading-tight"
          >
            Share with auditor
          </h2>
          <button
            type="button"
            onClick={handleClose}
            className="press-btn hover-surface inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-ink-muted hover-ink"
            aria-label="Close dialog"
          >
            <X className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div className="rounded-md bg-bg-elevated p-3.5 text-sm text-ink-secondary">
            <p className="font-semibold text-ink-primary">{facilityName}</p>
            <p className="mt-1 text-xs leading-relaxed">
              Gives this auditor read-only access to view your private numbers
              for this loan only. Other loans and offers stay private.
            </p>
            <p className="mt-2 text-xs leading-relaxed">
              If you share access before offers are matched or repaid, share
              once more afterward so the auditor can view the updated settlement
              numbers.
            </p>
          </div>

          <div>
            <label
              htmlFor="auditor-address-input"
              className="block text-xs font-medium text-ink-secondary"
            >
              Auditor wallet address
            </label>
            <input
              ref={inputRef}
              id="auditor-address-input"
              type="text"
              value={auditorAddress}
              onChange={(event) => {
                setAuditorAddress(event.target.value);
                if (error) setError(null);
              }}
              aria-invalid={error ? "true" : undefined}
              placeholder="0x4E8a19C3b20D7f65A14c83E90bD21f76C58A0219"
              className="mt-1.5 h-10 w-full rounded-md border border-border-strong bg-bg-surface px-3 font-mono text-sm text-ink-primary outline-none focus:border-accent"
            />
            {error ? (
              <p className="mt-1.5 text-xs font-medium text-status-danger">
                {error}
              </p>
            ) : null}
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-border-subtle pt-4">
            <button
              type="button"
              onClick={handleClose}
              className="press-btn hover-surface inline-flex h-10 items-center rounded-md border border-border-strong bg-bg-surface px-4 text-sm font-medium text-ink-primary"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={txPending}
              className="press-btn hover-accent inline-flex h-10 items-center rounded-md bg-accent px-4 text-sm font-semibold text-accent-ink disabled:cursor-not-allowed disabled:opacity-50"
            >
              {txPending ? "Sharing..." : "Share access"}
            </button>
          </div>
        </form>
      </div>
    </dialog>
  );
}
