import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import type { YieldTrancheBps } from "@/types/clearbook";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatUsd(amount: number, decimals = 0): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(amount);
}

export function formatNumber(value: number): string {
  return new Intl.NumberFormat("en-US").format(value);
}

export function formatPercent(bps: number, decimals = 1): string {
  return `${(bps / 100).toFixed(decimals)}%`;
}

export function formatTrancheLabel(bps: YieldTrancheBps): string {
  return formatPercent(bps, 1);
}

export function formatDateUtc(unixSeconds: number): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(unixSeconds * 1000));
}

export function truncateHex(value: string, head = 6, tail = 4): string {
  if (value.length <= head + tail + 3) {
    return value;
  }
  return `${value.slice(0, head)}...${value.slice(-tail)}`;
}

export function isValidEvmAddress(value: string): boolean {
  return /^0x[a-fA-F0-9]{40}$/.test(value.trim());
}

export function getBscScanUrl(
  type: "address" | "tx",
  value: string,
  chainId = 97
): string {
  const host = chainId === 56 ? "bscscan.com" : "testnet.bscscan.com";
  return `https://${host}/${type}/${value}`;
}

export function parseFheBool(raw: unknown): boolean {
  return (
    raw === true || raw === 1n || raw === 1 || raw === "1" || raw === "true"
  );
}
