"use client";

import { useEffect, useRef, useState } from "react";
import { Eye, X } from "lucide-react";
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
      setError("Enter a valid 0x EVM address (42 characters).");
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
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.05em] text-ink-muted">
              Selective compliance disclosure
            </p>
            <h2
              id="auditor-modal-title"
              className="mt-1 font-serif text-2xl font-semibold leading-tight tracking-[-0.015em]"
            >
              Grant audit access
            </h2>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="press-btn hover-surface inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-ink-muted hover-ink"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div className="rounded-lg border border-border-subtle bg-bg-inset p-3.5 text-sm text-ink-secondary">
            <p className="font-semibold text-ink-primary">
              Scope: {facilityName}
              {facilityId !== null ? ` (Facility #${facilityId})` : ""}
            </p>
            <p className="mt-1 text-xs leading-relaxed">
              Calls <code className="font-mono">grantFacilityAuditAccess</code>{" "}
              (issuer) or{" "}
              <code className="font-mono">grantTicketAuditAccess</code> (lender)
              on-chain to grant read-only FHE decryption permission for this
              scope only. Other facilities and unrelated counterparties remain
              private.
            </p>
          </div>

          <div>
            <label
              htmlFor="auditor-address-input"
              className="block text-sm font-medium text-ink-primary"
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
              aria-describedby={
                error ? "auditor-address-error" : "auditor-address-hint"
              }
              placeholder="0x4E8a19C3b20D7f65A14c83E90bD21f76C58A0219"
              className="mt-1.5 w-full rounded-lg border border-border-control bg-bg-surface px-3.5 py-2.5 font-mono text-sm text-ink-primary"
            />
            {error ? (
              <p
                id="auditor-address-error"
                className="mt-1.5 text-xs font-medium text-status-danger"
              >
                {error}
              </p>
            ) : (
              <p
                id="auditor-address-hint"
                className="mt-1.5 text-xs text-ink-muted"
              >
                The auditor decrypts locally with their own EIP-712 permit. No
                plaintext value is ever written on-chain.
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border-subtle pt-4">
            <button
              type="button"
              onClick={handleClose}
              className="press-btn hover-surface inline-flex min-h-[40px] items-center rounded-lg border border-border-control bg-bg-surface px-4 text-sm font-medium text-ink-primary"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={txPending}
              className="press-btn hover-accent inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-accent px-4 text-sm font-semibold text-accent-ink disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Eye className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span>{txPending ? "Granting..." : "Grant audit access"}</span>
            </button>
          </div>
        </form>
      </div>
    </dialog>
  );
}
