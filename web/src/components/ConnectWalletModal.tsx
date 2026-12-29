"use client";

import { useEffect, useRef, useState } from "react";
import { ExternalLink, ShieldCheck, Wallet, X } from "lucide-react";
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
    subtitle: "Browser extension for Chrome, Brave, Firefox, and Edge",
    url: "https://metamask.io/download/",
  },
  {
    name: "Rabby Wallet",
    subtitle: "Multi-chain EVM wallet with pre-sign transaction checks",
    url: "https://rabby.io/",
  },
  {
    name: "Trust Wallet",
    subtitle: "BNB Chain native browser extension",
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

  // Prefer discovered EIP-6963 wallets; fall back to generic injected only if window.ethereum exists.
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
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.05em] text-ink-muted">
              BSC Testnet (Chain ID 97)
            </p>
            <h2
              id="connect-wallet-title"
              className="mt-1 font-serif text-2xl font-semibold leading-tight tracking-[-0.015em]"
            >
              Connect wallet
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

        <div className="mt-5 space-y-4">
          {availableWallets.length > 0 ? (
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-[0.05em] text-ink-muted">
                Detected in browser
              </p>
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
                    className="press-btn hover-surface flex w-full items-center justify-between gap-3 rounded-lg border border-border-subtle bg-bg-surface px-4 py-3 text-left transition-colors disabled:opacity-60"
                  >
                    <span className="flex items-center gap-3">
                      {connector.icon ? (
                        <img
                          src={connector.icon}
                          alt=""
                          width={24}
                          height={24}
                          className="h-6 w-6 rounded-md object-contain"
                        />
                      ) : (
                        <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-bg-inset text-accent">
                          <Wallet
                            className="h-3.5 w-3.5"
                            strokeWidth={1.75}
                            aria-hidden="true"
                          />
                        </span>
                      )}
                      <span className="text-sm font-semibold text-ink-primary">
                        {displayName}
                      </span>
                    </span>
                    <span className="rounded-md bg-accent-soft px-2 py-0.5 text-[0.6875rem] font-semibold text-accent">
                      {isBusy ? "Connecting..." : "Detected"}
                    </span>
                  </button>
                );
              })}
            </div>
          ) : (
            <div
              role="status"
              className="rounded-lg border border-border-subtle bg-bg-inset p-3.5 text-sm text-ink-secondary"
            >
              <p className="font-semibold text-ink-primary">
                No browser wallet detected
              </p>
              <p className="mt-1 text-xs leading-relaxed">
                Install an EVM browser extension below, then reload this page to
                submit sealed tickets or sign EIP-712 decryption permits on BSC
                Testnet.
              </p>
            </div>
          )}

          {error ? (
            <p
              role="alert"
              className="rounded-lg border border-status-danger/30 bg-status-danger-soft px-3.5 py-2.5 text-xs font-medium text-status-danger"
            >
              {error}
            </p>
          ) : null}

          <div className="space-y-2 border-t border-border-subtle pt-4">
            <p className="text-xs font-semibold uppercase tracking-[0.05em] text-ink-muted">
              {availableWallets.length > 0
                ? "Other compatible wallets"
                : "Install a compatible wallet"}
            </p>
            <div className="space-y-1.5">
              {RECOMMENDED_WALLETS.map((item) => (
                <a
                  key={item.name}
                  href={item.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover-surface flex items-center justify-between gap-3 rounded-lg border border-border-subtle bg-bg-inset/60 px-3.5 py-2.5 text-left transition-colors"
                >
                  <div>
                    <p className="text-xs font-semibold text-ink-primary">
                      {item.name}
                    </p>
                    <p className="text-[0.6875rem] text-ink-muted">
                      {item.subtitle}
                    </p>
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

          <div className="flex items-start gap-2 rounded-lg bg-bg-inset px-3.5 py-2.5 text-[0.75rem] text-ink-muted">
            <ShieldCheck
              className="mt-0.5 h-3.5 w-3.5 shrink-0 text-status-ok"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <span>
              ClearBook never requests seed phrases. Decryption permits use
              scoped EIP-712 signatures cached locally in your browser.
            </span>
          </div>
        </div>
      </div>
    </dialog>
  );
}
