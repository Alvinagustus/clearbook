"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronRight, ExternalLink, X } from "lucide-react";
import type { Connector } from "wagmi";

interface ConnectWalletModalProps {
  open: boolean;
  connected: boolean;
  connectors: readonly Connector[];
  onClose: () => void;
  onSelectConnector: (
    connector: Connector,
    onError: (msg: string) => void
  ) => void;
}

const RECOMMENDED_WALLETS = [
  {
    name: "MetaMask",
    subtitle: "Chrome, Brave, Firefox, and Edge",
    url: "https://metamask.io/download/",
  },
  {
    name: "Rabby Wallet",
    subtitle: "Browser wallet for BNB Chain",
    url: "https://rabby.io/",
  },
  {
    name: "Trust Wallet",
    subtitle: "Browser extension",
    url: "https://trustwallet.com/browser-extension",
  },
] as const;

export function ConnectWalletModal({
  open,
  connected,
  connectors,
  onClose,
  onSelectConnector,
}: ConnectWalletModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [connectingId, setConnectingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [hasWindowEthereum, setHasWindowEthereum] = useState(false);

  useEffect(() => {
    setHasWindowEthereum(
      typeof window !== "undefined" &&
        Boolean((window as { ethereum?: unknown }).ethereum)
    );
  }, [open]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    if (connected && open) {
      setConnectingId(null);
      setError(null);
      onClose();
    }
  }, [connected, open, onClose]);

  const handleClose = () => {
    setConnectingId(null);
    setError(null);
    onClose();
  };

  const eip6963Wallets = connectors.filter(
    (c) => c.type === "injected" && c.id !== "injected"
  );
  const otherWallets = connectors.filter(
    (c) => c.type !== "injected" && c.id !== "injected"
  );
  const genericInjected = connectors.find((c) => c.id === "injected");

  const availableWallets: Connector[] = [
    ...eip6963Wallets,
    ...otherWallets,
    ...(eip6963Wallets.length === 0 && hasWindowEthereum && genericInjected
      ? [genericInjected]
      : []),
  ];

  const handlePick = (connector: Connector) => {
    setError(null);
    setConnectingId(connector.uid);
    onSelectConnector(connector, (msg) => {
      setConnectingId(null);
      setError(msg);
    });
  };

  return (
    <dialog
      ref={dialogRef}
      onClose={handleClose}
      onCancel={handleClose}
      className="clearbook-dialog"
      aria-labelledby="connect-wallet-title"
    >
      <div className="surface-popover p-6 text-ink-primary">
        <div className="flex items-start justify-between gap-4 border-b border-border-subtle pb-4">
          <h2
            id="connect-wallet-title"
            className="font-serif text-2xl font-semibold leading-tight"
          >
            Connect wallet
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

        <div className="mt-5 space-y-5">
          {availableWallets.length > 0 ? (
            <div className="divide-y divide-border-subtle border-y border-border-subtle">
              {availableWallets.map((connector) => {
                const isBusy = connectingId === connector.uid;
                const displayName =
                  connector.id === "injected"
                    ? "Browser Wallet"
                    : connector.name;
                return (
                  <button
                    key={connector.uid}
                    type="button"
                    disabled={connectingId !== null}
                    onClick={() => handlePick(connector)}
                    className="press-btn hover-surface flex w-full items-center justify-between gap-3 px-2 py-3.5 text-left disabled:opacity-60"
                  >
                    <span className="flex items-center gap-3">
                      {connector.icon ? (
                        <img
                          src={connector.icon}
                          alt=""
                          width={24}
                          height={24}
                          className="h-6 w-6 rounded object-contain"
                        />
                      ) : null}
                      <span className="text-sm font-semibold text-ink-primary">
                        {isBusy ? "Connecting..." : displayName}
                      </span>
                    </span>
                    <ChevronRight
                      className="h-4 w-4 text-ink-muted"
                      strokeWidth={2}
                      aria-hidden="true"
                    />
                  </button>
                );
              })}
            </div>
          ) : (
            <p className="text-sm text-ink-secondary">
              No browser wallet found. Install one below, then reload this page.
            </p>
          )}

          {error ? (
            <p
              role="alert"
              className="rounded-md bg-status-danger-soft px-3.5 py-2.5 text-xs font-medium text-status-danger"
            >
              {error}
            </p>
          ) : null}

          <div>
            <p className="mb-2 text-xs font-medium text-ink-muted">
              {availableWallets.length > 0
                ? "Other wallets"
                : "Install a wallet"}
            </p>
            <div className="divide-y divide-border-subtle border-y border-border-subtle">
              {RECOMMENDED_WALLETS.map((item) => (
                <a
                  key={item.name}
                  href={item.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover-surface flex items-center justify-between gap-3 px-2 py-3 text-left no-underline"
                >
                  <div>
                    <p className="text-sm font-medium text-ink-primary">
                      {item.name}
                    </p>
                    <p className="text-xs text-ink-muted">{item.subtitle}</p>
                  </div>
                  <ExternalLink
                    className="h-3.5 w-3.5 shrink-0 text-ink-muted"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                </a>
              ))}
            </div>
          </div>
        </div>
      </div>
    </dialog>
  );
}
