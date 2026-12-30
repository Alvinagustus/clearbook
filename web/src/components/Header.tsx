"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogOut, Moon, Sun } from "lucide-react";
import { cn, formatUsd, truncateHex } from "@/lib/utils";
import type { ThemeMode, WalletSummary } from "@/types/clearbook";

interface HeaderProps {
  wallet?: WalletSummary;
  onConnectWallet?: () => void;
  onDisconnectWallet?: () => void;
  onSwitchNetwork?: () => void;
  onOpenShieldModal?: () => void;
  wrongNetworkBanner?: boolean;
  /** Landing page shows a simpler top bar without wallet actions */
  minimal?: boolean;
}

const ROUTES = [
  { href: "/", label: "Overview" },
  { href: "/desk", label: "Lend" },
  { href: "/borrow", label: "Borrow" },
  { href: "/proof", label: "Privacy Proof" },
] as const;

export function Header({
  wallet,
  onConnectWallet,
  onDisconnectWallet,
  onSwitchNetwork,
  onOpenShieldModal,
  wrongNetworkBanner = false,
  minimal = false,
}: HeaderProps) {
  const pathname = usePathname();
  const [theme, setTheme] = useState<ThemeMode>("light");
  const [scrolled, setScrolled] = useState(false);
  const [copiedWallet, setCopiedWallet] = useState(false);

  const isWrongChain =
    wrongNetworkBanner ||
    Boolean(
      wallet?.connected &&
        wallet.chainId !== undefined &&
        wallet.chainId !== wallet.expectedChainId
    );
  const isTestnet = !wallet?.connected || wallet.chainId === 97;

  useEffect(() => {
    const current = document.documentElement.getAttribute("data-theme");
    if (current === "dark" || current === "light") {
      setTheme(current);
    }
  }, []);

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 8);
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const toggleTheme = () => {
    const next: ThemeMode = theme === "light" ? "dark" : "light";
    const root = document.documentElement;
    root.classList.add("theme-switching");
    root.setAttribute("data-theme", next);
    setTheme(next);
    try {
      localStorage.setItem("clearbook-theme", next);
    } catch {
      // Storage may be disabled in private browsing.
    }
    void root.offsetHeight;
    requestAnimationFrame(() => {
      root.classList.remove("theme-switching");
    });
  };

  return (
    <header
      className={cn(
        "sticky top-0 z-40 w-full border-b border-border-subtle transition-colors duration-150",
        scrolled ? "backdrop-blur-md" : "bg-bg-surface"
      )}
      style={
        scrolled ? { backgroundColor: "var(--header-scrolled)" } : undefined
      }
    >
      <div className="mx-auto flex h-16 w-full max-w-page items-center justify-between gap-2 px-4 sm:gap-4 sm:px-8 lg:px-10">
        {/* Left: Wordmark + Navigation */}
        <div className="flex min-w-0 items-center gap-8">
          <Link
            href="/"
            className="inline-flex shrink-0 items-center gap-2.5 font-serif text-[1.375rem] font-semibold tracking-[-0.02em] text-ink-primary no-underline"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 32 32"
              fill="none"
              className="h-7 w-7 shrink-0"
              aria-hidden="true"
            >
              <rect width="32" height="32" rx="7" fill="#0B0E14" />
              <g transform="translate(4, 4)" fill="none">
                <rect
                  x="2.5"
                  y="3.5"
                  width="19"
                  height="17"
                  rx="2.5"
                  stroke="#FFFFFF"
                  strokeWidth="2"
                />
                <line
                  x1="9"
                  y1="3.5"
                  x2="9"
                  y2="20.5"
                  stroke="#FFFFFF"
                  strokeWidth="2"
                />
                <line
                  x1="12.5"
                  y1="8.5"
                  x2="18"
                  y2="8.5"
                  stroke="#F0B90B"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
                <line
                  x1="12.5"
                  y1="12"
                  x2="18"
                  y2="12"
                  stroke="#F0B90B"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
                <line
                  x1="12.5"
                  y1="15.5"
                  x2="16"
                  y2="15.5"
                  stroke="#F0B90B"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
              </g>
            </svg>
            <span>ClearBook</span>
          </Link>

          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-1 md:flex"
          >
            {ROUTES.map((route) => {
              const isActive =
                route.href === "/"
                  ? pathname === "/"
                  : pathname.startsWith(route.href);
              return (
                <Link
                  key={route.href}
                  href={route.href}
                  aria-current={isActive ? "page" : undefined}
                  className={cn(
                    "press-btn rounded-md px-3 py-1.5 text-sm font-medium no-underline",
                    isActive
                      ? "bg-bg-elevated text-accent font-semibold"
                      : "text-ink-secondary hover-ink"
                  )}
                >
                  {route.label}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Right: Plain network label, Theme toggle, Get test USDC, Wallet */}
        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          {isWrongChain && onSwitchNetwork ? (
            <button
              type="button"
              onClick={onSwitchNetwork}
              className="press-btn hidden h-9 items-center rounded-md bg-status-warning-soft px-3 text-xs font-semibold text-status-warning sm:inline-flex"
            >
              Wrong network
            </button>
          ) : (
            <span className="hidden text-xs font-medium text-ink-muted lg:inline">
              {wallet?.chainId === 56 ? "BSC Mainnet" : "BSC Testnet"}
            </span>
          )}

          {/* Light / Dark Slate toggle */}
          <button
            type="button"
            onClick={toggleTheme}
            className="press-btn hover-surface inline-flex h-9 w-9 items-center justify-center rounded-md text-ink-secondary hover-ink"
            aria-label={
              theme === "light" ? "Switch to dark mode" : "Switch to light mode"
            }
            title={
              theme === "light" ? "Switch to dark mode" : "Switch to light mode"
            }
          >
            {theme === "light" ? (
              <Moon className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            ) : (
              <Sun className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            )}
          </button>

          {minimal ? (
            <Link
              href="/desk"
              className="press-btn hover-surface inline-flex h-9 items-center rounded-md border border-border-strong bg-bg-surface px-3 text-xs font-medium text-ink-primary no-underline whitespace-nowrap sm:px-4 sm:text-sm"
            >
              Open Lending Desk
            </Link>
          ) : (
            <>
              {onOpenShieldModal ? (
                <button
                  type="button"
                  onClick={onOpenShieldModal}
                  className="press-btn hover-surface hidden h-9 items-center rounded-md px-3 text-sm font-medium text-accent whitespace-nowrap sm:inline-flex"
                >
                  {wallet?.connected && wallet.cUsdcBalanceUsd !== undefined ? (
                    <span className="font-mono num-tabular">
                      {formatUsd(wallet.cUsdcBalanceUsd)} cUSDC
                    </span>
                  ) : (
                    <span>
                      {isTestnet ? "Get test USDC" : "Shield USDC"}
                    </span>
                  )}
                </button>
              ) : null}

              {wallet?.connected && wallet.address ? (
                <div className="inline-flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      if (!wallet.address) return;
                      void navigator.clipboard
                        ?.writeText(wallet.address)
                        .then(() => {
                          setCopiedWallet(true);
                          window.setTimeout(() => setCopiedWallet(false), 1800);
                        })
                        .catch(() => undefined);
                    }}
                    className="press-btn hover-surface inline-flex h-9 items-center rounded-md border border-border-strong bg-bg-surface px-3 text-xs font-medium text-ink-primary whitespace-nowrap"
                    title={`Copy ${wallet.address}`}
                    aria-label={
                      copiedWallet
                        ? "Wallet address copied"
                        : `Copy wallet address ${wallet.address}`
                    }
                  >
                    <bdi className="font-mono num-tabular">
                      {copiedWallet
                        ? "Copied"
                        : truncateHex(wallet.address, 5, 4)}
                    </bdi>
                  </button>
                  {onDisconnectWallet ? (
                    <button
                      type="button"
                      onClick={onDisconnectWallet}
                      className="press-btn hover-surface inline-flex h-9 w-9 items-center justify-center rounded-md text-ink-secondary hover-ink"
                      aria-label="Disconnect wallet"
                      title="Disconnect wallet"
                    >
                      <LogOut
                        className="h-4 w-4"
                        strokeWidth={1.75}
                        aria-hidden="true"
                      />
                    </button>
                  ) : null}
                </div>
              ) : onConnectWallet ? (
                <button
                  type="button"
                  onClick={onConnectWallet}
                  className="press-btn hover-surface inline-flex h-9 items-center rounded-md border border-border-strong bg-bg-surface px-3 text-xs font-medium text-ink-primary whitespace-nowrap sm:px-4 sm:text-sm"
                >
                  Connect wallet
                </button>
              ) : null}
            </>
          )}
        </div>
      </div>

      {/* Mobile navigation bar */}
      <nav
        aria-label="Mobile navigation"
        className="flex items-center gap-1 border-t border-border-subtle px-4 py-2 md:hidden"
      >
        {ROUTES.map((route) => {
          const isActive =
            route.href === "/"
              ? pathname === "/"
              : pathname.startsWith(route.href);
          return (
            <Link
              key={route.href}
              href={route.href}
              aria-current={isActive ? "page" : undefined}
              className={cn(
                "flex-1 rounded-md py-1.5 text-center text-xs font-medium no-underline",
                isActive
                  ? "bg-bg-elevated text-accent font-semibold"
                  : "text-ink-secondary"
              )}
            >
              {route.label}
            </Link>
          );
        })}
      </nav>

      {/* Exception-only Wrong Network banner */}
      {isWrongChain && onSwitchNetwork ? (
        <div
          role="alert"
          className="border-t border-border-subtle bg-status-warning-soft"
        >
          <div className="mx-auto flex w-full max-w-page flex-wrap items-center justify-between gap-2 px-4 py-2.5 sm:px-8 lg:px-10">
            <p className="text-xs font-medium text-status-warning sm:text-sm">
              Your wallet is on the wrong network. Switch to{" "}
              {wallet?.expectedChainId === 56
                ? "BSC Mainnet"
                : "BSC Testnet"}{" "}
              to continue.
            </p>
            <button
              type="button"
              onClick={onSwitchNetwork}
              className="press-btn inline-flex h-8 items-center rounded-md border border-status-warning bg-bg-surface px-3 text-xs font-semibold text-status-warning"
            >
              Switch to{" "}
              {wallet?.expectedChainId === 56
                ? "BSC Mainnet"
                : "BSC Testnet"}
            </button>
          </div>
        </div>
      ) : null}
    </header>
  );
}
