"use client";

import Link from "next/link";
import { Header } from "@/components/Header";

/**
 * Route 1 (/): Clean editorial Overview & Judge/User entry page.
 * One strong visual anchor ("How a private loan clears"), one filled primary button,
 * and plain everyday financial English throughout.
 */
export function LandingShell() {
  return (
    <div className="flex min-h-dvh flex-col bg-bg-primary text-ink-primary">
      <Header minimal />

      <main
        id="main-content"
        className="mx-auto flex w-full max-w-page flex-1 flex-col gap-14 px-5 py-12 sm:px-8 lg:px-10 lg:py-16"
      >
        {/* Hero + Single Strong Visual Anchor */}
        <section className="grid grid-cols-1 items-start gap-10 lg:grid-cols-12 lg:gap-12">
          <div className="flex flex-col gap-5 pt-1 lg:col-span-6">
            <h1 className="font-serif text-[2.25rem] font-semibold leading-[1.12] tracking-[-0.02em] text-ink-primary sm:text-[2.75rem]">
              Private corporate lending on BNB Chain.
            </h1>
            <p className="max-w-xl text-[0.9375rem] leading-relaxed text-ink-secondary sm:text-base">
              Companies borrow funds without revealing their target amount or
              maximum interest rate. Lenders submit private offers that stay
              hidden from competitors, matched on-chain with Zama FHE.
            </p>
          </div>

          {/* Visual Anchor: Clean 3-row architectural clearing diagram */}
          <figure
            aria-label="How a private loan clears"
            className="rounded-lg bg-bg-elevated p-6 sm:p-7 lg:col-span-6"
          >
            <figcaption className="mb-4 text-xs font-semibold uppercase tracking-[0.06em] text-ink-muted">
              How a private loan clears
            </figcaption>

            <div className="flex flex-col divide-y divide-border-subtle border-y border-border-subtle">
              <div className="flex items-baseline justify-between gap-4 py-4">
                <div className="flex items-baseline gap-4">
                  <span className="font-mono text-xs text-ink-muted">01</span>
                  <span className="text-sm font-semibold text-ink-primary sm:text-[0.9375rem]">
                    Private loan target &amp; rate cap
                  </span>
                </div>
                <span className="font-mono text-xs text-ink-secondary">
                  Hidden by borrower
                </span>
              </div>

              <div className="flex items-baseline justify-between gap-4 py-4">
                <div className="flex items-baseline gap-4">
                  <span className="font-mono text-xs text-ink-muted">02</span>
                  <span className="text-sm font-semibold text-ink-primary sm:text-[0.9375rem]">
                    Private lender offers
                  </span>
                </div>
                <span className="font-mono text-xs text-ink-secondary">
                  Public rate · Private amount
                </span>
              </div>

              <div className="flex items-baseline justify-between gap-4 py-4">
                <div className="flex items-baseline gap-4">
                  <span className="font-mono text-xs text-ink-muted">03</span>
                  <span className="text-sm font-semibold text-ink-primary sm:text-[0.9375rem]">
                    Public repayment check
                  </span>
                </div>
                <span className="font-mono text-xs font-medium text-solvency-repaid">
                  Repaid: Yes
                </span>
              </div>
            </div>
          </figure>
        </section>

        {/* Two Immediate Entry Paths for Judges & Users */}
        <section
          aria-label="Choose how to test ClearBook"
          className="grid grid-cols-1 gap-10 border-t border-border-subtle pt-10 md:grid-cols-2 lg:gap-12"
        >
          {/* Path 1: Primary filled CTA (60-second wallet-free check) */}
          <div className="flex flex-col justify-between gap-6">
            <div className="flex flex-col gap-2">
              <span className="text-xs font-medium text-ink-muted">
                No wallet needed
              </span>
              <h2 className="font-serif text-2xl font-semibold text-ink-primary">
                60-Second Judge Check
              </h2>
              <p className="max-w-lg text-[0.9375rem] leading-relaxed text-ink-secondary">
                Check the live BNB Chain contract, confirm loan amounts stay
                private with Zama FHE, and verify a completed repayment via the
                Zama Relayer in one click.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-4">
              <Link
                href="/proof?run=1"
                className="press-btn hover-accent inline-flex h-11 items-center justify-center rounded-md bg-accent px-5 text-sm font-semibold text-accent-ink no-underline"
              >
                Run 60s live check
              </Link>
              <span className="text-xs text-ink-muted">
                Read-only live verification
              </span>
            </div>
          </div>

          {/* Path 2: Secondary outline CTA (full end-to-end with wallet) */}
          <div className="flex flex-col justify-between gap-6">
            <div className="flex flex-col gap-2">
              <span className="text-xs font-medium text-ink-muted">
                With your wallet
              </span>
              <h2 className="font-serif text-2xl font-semibold text-ink-primary">
                Try the Lending Desk
              </h2>
              <p className="max-w-lg text-[0.9375rem] leading-relaxed text-ink-secondary">
                Get free test USDC, submit a private loan offer, match offers
                on-chain, and reveal your own numbers locally.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-4">
              <Link
                href="/desk"
                className="press-btn hover-surface inline-flex h-11 items-center justify-center rounded-md border border-border-strong bg-bg-surface px-5 text-sm font-semibold text-ink-primary no-underline"
              >
                Open Lend Desk
              </Link>
              <Link
                href="/borrow"
                className="text-xs font-semibold text-accent underline underline-offset-4"
              >
                Or create a loan (Borrow)
              </Link>
            </div>
          </div>
        </section>

        {/* Simple 3-Step Summary */}
        <section className="flex flex-col gap-6 border-t border-border-subtle pt-10">
          <h2 className="font-serif text-[1.75rem] font-semibold text-ink-primary">
            How it works
          </h2>

          <div className="grid grid-cols-1 gap-8 md:grid-cols-3 lg:gap-10">
            <div className="flex flex-col gap-2">
              <span className="text-xs font-semibold text-accent">Step 1</span>
              <h3 className="text-base font-semibold text-ink-primary">
                Borrower opens a loan
              </h3>
              <p className="text-sm leading-relaxed text-ink-secondary">
                Sets a private funding target and private maximum interest rate.
              </p>
            </div>

            <div className="flex flex-col gap-2">
              <span className="text-xs font-semibold text-accent">Step 2</span>
              <h3 className="text-base font-semibold text-ink-primary">
                Lenders submit private offers
              </h3>
              <p className="text-sm leading-relaxed text-ink-secondary">
                Pick an interest rate and hide the dollar amount before sending
                it on-chain.
              </p>
            </div>

            <div className="flex flex-col gap-2">
              <span className="text-xs font-semibold text-accent">Step 3</span>
              <h3 className="text-base font-semibold text-ink-primary">
                Matched privately on-chain
              </h3>
              <p className="text-sm leading-relaxed text-ink-secondary">
                The lowest interest rates are filled first, and anyone can
                verify repayment without seeing dollar amounts.
              </p>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-border-subtle bg-bg-surface">
        <div className="mx-auto flex w-full max-w-page flex-wrap items-center justify-between gap-4 px-5 py-5 text-xs font-medium text-ink-muted sm:px-8 lg:px-10">
          <span>Live on BNB Chain (BSC Testnet)</span>
          <span>Powered by Zama FHE &amp; ERC-7984</span>
          <span>Sourcify Exact Match Verified</span>
          <span>Open Source MIT</span>
        </div>
      </footer>
    </div>
  );
}
