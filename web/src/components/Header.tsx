"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AlertTriangle, Coins, LogOut, Moon, Sun, Wallet } from "lucide-react";
import { ClearBookMark } from "@/components/ClearBookMark";
import { cn, formatUsd, truncateHex } from "@/lib/utils";
import type { ThemeMode, WalletSummary } from "@/types/clearbook";

interface HeaderProps {
  wallet: WalletSummary;
  onConnectWallet: () => void;
  onDisconnectWallet?: () => void;
  onSwitchNetwork: () => void;
  onOpenShieldModal: () => void;
  wrongNetworkBanner?: boolean;
}

const ROUTES = [
  { href: "/", label: "Bookbuilding Desk" },
  { href: "/proof", label: "Verification / Proof" },
] as const;

export function Header({
  wallet,
  onConnectWallet,
  onDisconnectWallet,
  onSwitchNetwork,
  onOpenShieldModal,
  wrongNetworkBanner = false,
}: HeaderProps) {
  const pathname = usePathname();
  const [theme, setTheme] = useState<ThemeMode>("light");
  const [scrolled, setScrolled] = useState(false);
  const [copiedWallet, setCopiedWallet] = useState(false);

  const activeRouteIndex = pathname === "/proof" ? 1 : 0;
  const isWrongChain =
    wrongNetworkBanner ||
    (wallet.connected &&
      wallet.chainId !== undefined &&
      wallet.chainId !== wallet.expectedChainId);
  const isTestnet = wallet.chainId === 97 || !wallet.connected;

  useEffect(() => {
    const current = document.documentElement.getAttribute("data-theme");
    if (current === "dark" || current === "light") {
      setTheme(current);
    }
  }, []);

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 8);
    };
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
      // Storage may be disabled in private browsing contexts.
    }
    // Force style flush before removing transition suppression.
    void root.offsetHeight;
    requestAnimationFrame(() => {
      root.classList.remove("theme-switching");
    });
  };

  return (
    <header
      className={cn(
        "sticky top-0 z-40 w-full border-b transition-colors duration-150 ease-clearbook",
        scrolled
          ? "border-border-subtle backdrop-blur-md"
          : "border-border-subtle/70 bg-bg-primary"
      )}
      style={
        scrolled ? { backgroundColor: "var(--header-scrolled)" } : undefined
      }
    >
      <div className="flex h-[68px] w-full items-center justify-between gap-4 px-5 sm:px-8 lg:px-12 xl:px-16">
        {/* Leading: ClearBook geometric mark + serif wordmark */}
        <Link
          href="/"
          className="inline-flex shrink-0 items-center gap-2.5 text-ink-primary no-underline hover-ink"
        >
          <ClearBookMark className="text-accent" />
          <span className="font-serif text-[1.5rem] font-semibold leading-none tracking-[-0.025em] whitespace-nowrap">
            ClearBook
          </span>
        </Link>

        {/* Center: Architectural hairline route switcher (desktop) */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center"
        >
          <div className="relative grid grid-cols-2 rounded-[4px] border border-border-subtle bg-bg-elevated p-0.5">
            <span
              aria-hidden="true"
              className="pill-thumb pointer-events-none absolute inset-y-0.5 start-0.5 w-[calc(50%-2px)] border-b-2 border-brass bg-bg-surface shadow-sm"
              style={{
                transform: `translateX(${activeRouteIndex * 100}%)`,
              }}
            />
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
                    "relative z-10 inline-flex h-9 items-center justify-center rounded-[2px] px-5 text-[0.875rem] font-medium whitespace-nowrap no-underline transition-colors duration-150",
                    isActive
                      ? "text-ink-primary font-semibold"
                      : "text-ink-secondary hover-ink"
                  )}
                >
                  {route.label}
                </Link>
              );
            })}
          </div>
        </nav>

        {/* Trailing: Network / Faucet & Shield / Theme / Wallet */}
        <div className="flex shrink-0 items-center gap-2">
          {/* Network indicator */}
          {isWrongChain ? (
            <button
              type="button"
              onClick={onSwitchNetwork}
              className="press-btn inline-flex h-9 items-center gap-1.5 rounded-[4px] border border-status-warning bg-status-warning-soft px-3 text-[0.8125rem] font-semibold text-status-warning whitespace-nowrap"
            >
              <AlertTriangle
                className="h-3.5 w-3.5 shrink-0"
                strokeWidth={2}
                aria-hidden="true"
              />
              <span className="hidden sm:inline">Switch network</span>
            </button>
          ) : (
            <span className="hidden lg:inline-flex h-9 items-center gap-2 rounded-[4px] border border-border-subtle bg-bg-inset px-3 text-[0.8125rem] font-medium text-ink-secondary whitespace-nowrap">
              <span
                className="h-1.5 w-1.5 rounded-full bg-status-ok"
                aria-hidden="true"
              />
              {wallet.chainId === 56 ? "BSC Mainnet" : "BSC Testnet"}
            </span>
          )}

          {/* cUSDC Balance / Shield & Faucet modal trigger */}
          <button
            type="button"
            onClick={onOpenShieldModal}
            className="press-btn hover-surface inline-flex h-9 items-center gap-1.5 rounded-[4px] border border-border-control bg-bg-surface px-3 text-[0.8125rem] font-medium text-ink-primary whitespace-nowrap"
            aria-label={
              isTestnet
                ? "Open testnet faucet and shield modal"
                : "Open shield modal"
            }
          >
            <Coins
              className="h-3.5 w-3.5 shrink-0 text-ink-muted"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            {wallet.connected && wallet.cUsdcBalanceUsd !== undefined ? (
              <span className="font-mono num-tabular">
                {formatUsd(wallet.cUsdcBalanceUsd)}
                <span className="hidden sm:inline text-ink-muted"> cUSDC</span>
              </span>
            ) : (
              <span className="hidden sm:inline">
                {isTestnet ? "Faucet & Shield" : "Shield"}
              </span>
            )}
          </button>

          {/* Theme toggle */}
          <button
            type="button"
            onClick={toggleTheme}
            className="press-btn hover-surface inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[4px] border border-border-control bg-bg-surface text-ink-secondary hover-ink"
            aria-label={
              theme === "light" ? "Switch to dark theme" : "Switch to light theme"
            }
            title={
              theme === "light" ? "Switch to dark theme" : "Switch to light theme"
            }
          >
            {theme === "light" ? (
              <Moon className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            ) : (
              <Sun className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            )}
          </button>

          {/* Wallet connect / address chip + disconnect */}
          {wallet.connected && wallet.address ? (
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
                className="press-btn hover-surface inline-flex h-9 items-center gap-1.5 rounded-[4px] border border-border-control bg-bg-surface px-3 text-[0.8125rem] font-medium text-ink-primary whitespace-nowrap"
                title={`Copy ${wallet.address}`}
                aria-label={
                  copiedWallet
                    ? "Wallet address copied"
                    : `Copy wallet address ${wallet.address}`
                }
              >
                <Wallet
                  className="h-3.5 w-3.5 shrink-0 text-ink-muted"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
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
                  className="press-btn hover-surface inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[4px] border border-border-control bg-bg-surface text-ink-secondary hover-ink"
                  aria-label="Disconnect wallet"
                  title="Disconnect wallet"
                >
                  <LogOut
                    className="h-3.5 w-3.5"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                </button>
              ) : null}
            </div>
          ) : (
            <button
              type="button"
              onClick={onConnectWallet}
              className="press-btn hover-accent inline-flex h-9 items-center gap-1.5 rounded-[4px] bg-accent px-4 text-[0.8125rem] font-semibold text-accent-ink whitespace-nowrap"
            >
              Connect wallet
            </button>
          )}
        </div>
      </div>

      {/* Mobile route switcher bar */}
      <nav
        aria-label="Mobile navigation"
        className="flex md:hidden border-t border-border-subtle px-4 py-2"
      >
        <div className="relative grid w-full grid-cols-2 rounded-[4px] border border-border-subtle bg-bg-elevated p-0.5">
          <span
            aria-hidden="true"
            className="pill-thumb pointer-events-none absolute inset-y-0.5 start-0.5 w-[calc(50%-2px)] border-b-2 border-brass bg-bg-surface shadow-sm"
            style={{
              transform: `translateX(${activeRouteIndex * 100}%)`,
            }}
          />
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
                  "relative z-10 inline-flex h-8 items-center justify-center rounded-[2px] px-2 text-[0.8125rem] font-medium whitespace-nowrap no-underline transition-colors duration-150",
                  isActive
                    ? "text-ink-primary font-semibold"
                    : "text-ink-secondary"
                )}
              >
                {route.label}
              </Link>
            );
          })}
        </div>
      </nav>

      {/* Wrong network inline bar */}
      {isWrongChain ? (
        <div
          role="alert"
          className="border-t border-status-warning/30 bg-status-warning-soft"
        >
          <div className="flex w-full flex-wrap items-center justify-between gap-2 px-5 py-2.5 sm:px-8 lg:px-12 xl:px-16">
            <p className="inline-flex items-center gap-2 text-[0.8125rem] font-medium text-status-warning">
              <AlertTriangle
                className="h-3.5 w-3.5 shrink-0"
                strokeWidth={2}
                aria-hidden="true"
              />
              <span>
                Wrong network detected
                {wallet.chainId !== undefined
                  ? ` (chain ${wallet.chainId})`
                  : ""}
                . Switch to{" "}
                {wallet.expectedChainId === 56
                  ? "BSC Mainnet (56)"
                  : "BSC Testnet (97)"}{" "}
                to submit sealed tickets or decrypt allocations.
              </span>
            </p>
            <button
              type="button"
              onClick={onSwitchNetwork}
              className="press-btn inline-flex h-8 items-center rounded-[4px] border border-status-warning bg-bg-surface px-3 text-[0.8125rem] font-semibold text-status-warning"
            >
              {wallet.expectedChainId === 56
                ? "Switch to BSC Mainnet 56"
                : "Switch to BSC Testnet 97"}
            </button>
          </div>
        </div>
      ) : null}
    </header>
  );
}
