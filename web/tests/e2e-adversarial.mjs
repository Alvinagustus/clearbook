import { createRequire } from "node:module";
import assert from "node:assert/strict";

const require = createRequire(import.meta.url);
const pwPath = process.env.PW_CORE_PATH || "playwright-core";
const { chromium } = require(pwPath);

const BASE_URL = process.env.BASE_URL || "http://127.0.0.1:3098";
const EXECUTABLE_PATH = process.env.CHROME_PATH || undefined;

const ISSUER_ADDR = "0xc5709A4ac77Da3C3531DcdCfB6fD6C84DC93b5B6";
const LENDER_ADDR = "0x1111111111111111111111111111111111112222";

const results = [];
const consoleIssues = [];
const pageErrors = [];
const networkErrors = [];

function record(name, status, detail = "") {
  results.push({ name, status, detail });
  const icon = status === "PASS" ? "[PASS]" : status === "WARN" ? "[WARN]" : "[FAIL]";
  console.log(`${icon} ${name}${detail ? ` -> ${detail}` : ""}`);
}

function attachListeners(page, label) {
  page.on("console", (msg) => {
    const type = msg.type();
    const text = msg.text();
    if (type === "error") {
      consoleIssues.push({ label, type, text });
    } else if (type === "warning" && /hydrat|mismatch|did not match|each child/i.test(text)) {
      consoleIssues.push({ label, type: "hydration-warn", text });
    }
  });
  page.on("pageerror", (err) => {
    pageErrors.push({ label, error: err.message });
  });
  page.on("response", (res) => {
    if (res.status() >= 500) {
      networkErrors.push({ label, url: res.url(), status: res.status() });
    }
  });
}

function makeMockProviderScript({ address, chainIdHex }) {
  return `
    (() => {
      const listeners = {};
      const calls = [];
      let currentChain = "${chainIdHex}";
      let currentAccounts = ["${address}"];
      window.__mockEthCalls = calls;
      window.__mockSetChain = (nextHex) => {
        currentChain = nextHex;
        (listeners["chainChanged"] || []).forEach((fn) => fn(nextHex));
      };
      window.ethereum = {
        isMetaMask: true,
        selectedAddress: null,
        chainId: currentChain,
        on(event, fn) {
          listeners[event] = listeners[event] || [];
          listeners[event].push(fn);
        },
        removeListener(event, fn) {
          listeners[event] = (listeners[event] || []).filter((x) => x !== fn);
        },
        async request({ method, params }) {
          calls.push({ method, params: params ?? null });
          switch (method) {
            case "eth_requestAccounts":
            case "eth_accounts":
              window.ethereum.selectedAddress = currentAccounts[0];
              return currentAccounts;
            case "eth_chainId":
              return currentChain;
            case "net_version":
              return String(parseInt(currentChain, 16));
            case "wallet_switchEthereumChain": {
              const target = params?.[0]?.chainId;
              if (target) {
                currentChain = target;
                window.ethereum.chainId = target;
                (listeners["chainChanged"] || []).forEach((fn) => fn(target));
              }
              return null;
            }
            case "wallet_addEthereumChain":
              return null;
            case "wallet_requestPermissions":
              return [{ parentCapability: "eth_accounts" }];
            case "wallet_revokePermissions":
              return null;
            default:
              throw Object.assign(new Error("Mock unsupported method: " + method), { code: 4200 });
          }
        },
      };
    })();
  `;
}

async function waitForFacilities(page) {
  await page.waitForSelector("h2#desk-facility-title", { timeout: 25_000 });
  await page.waitForTimeout(800);
}

async function main() {
  const browser = await chromium.launch({
    executablePath: EXECUTABLE_PATH,
    headless: true,
    args: ["--no-sandbox", "--disable-setuid-sandbox"],
  });

  try {
    // ------------------------------------------------------------------
    // CASE A: No wallet extension installed (no window.ethereum)
    // ------------------------------------------------------------------
    console.log("\n=== CASE A: No Wallet Extension Installed ===");
    {
      const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
      const page = await ctx.newPage();
      attachListeners(page, "case-a-no-wallet");

      await page.goto(BASE_URL, { waitUntil: "networkidle", timeout: 30_000 });
      await waitForFacilities(page);

      const headerConnect = page.locator("header").getByRole("button", { name: "Connect wallet" });
      await headerConnect.click();
      await page.waitForTimeout(1000);

      // Check if any role=status / role=alert / dialog appeared
      const noticeText = await page.locator('[role="status"], [role="alert"], dialog[open]').allInnerTexts();
      const joined = noticeText.join(" | ").trim();
      if (joined && /@wagmi\/core|Provider not found\.\s*Version:/i.test(joined)) {
        record(
          "Case A: No-wallet Connect shows friendly guidance (no raw wagmi error)",
          "FAIL",
          `Raw internal error leaked to user: "${joined}"`
        );
      } else if (joined && /install metamask|install rabby|no wallet|wallet extension/i.test(joined)) {
        record("Case A: No-wallet Connect shows friendly guidance (no raw wagmi error)", "PASS", joined.slice(0, 140));
      } else {
        record(
          "Case A: No-wallet Connect shows friendly guidance (no raw wagmi error)",
          "FAIL",
          `No clear wallet guidance shown! Notice text: "${joined || "(empty)"}"`
        );
      }

      // Check Faucet & Shield modal title when disconnected
      await page.getByRole("button", { name: /faucet and shield/i }).click();
      await page.waitForTimeout(400);
      const modalTitle = await page.locator("#shield-modal-title").innerText().catch(() => "");
      const hasFaucetText = await page.locator("dialog[open]").getByText("BSC Testnet faucet").count();
      if (hasFaucetText > 0) {
        record("Case A: Disconnected Faucet & Shield modal shows testnet faucet", "PASS", modalTitle);
      } else {
        record(
          "Case A: Disconnected Faucet & Shield modal shows testnet faucet",
          "WARN",
          `Header button says "Faucet & Shield" but modal title is "${modalTitle}" and faucet section is hidden when chainId is undefined.`
        );
      }
      await page.getByRole("button", { name: "Close modal" }).click();
      await page.waitForTimeout(250);

      // Check Case E-req: Disconnected user on Facility #1 (non-open) still has ENABLED Connect wallet CTA
      const discFacRows = await page.locator('section[aria-labelledby="facilities-heading"] button:not([role="tab"])').all();
      if (discFacRows.length >= 2) {
        await discFacRows[1].click();
        await page.waitForTimeout(350);
        const deskCta = page.locator("section form").getByRole("button", { name: /connect wallet/i });
        const ctaEnabled = (await deskCta.count()) > 0 && (await deskCta.isEnabled());
        record(
          "Case A: Disconnected user on Facility #1 has ENABLED Connect wallet CTA",
          ctaEnabled ? "PASS" : "FAIL",
          `count=${await deskCta.count()}, enabled=${ctaEnabled}`
        );
      } else {
        record("Case A: Disconnected user on Facility #1 has ENABLED Connect wallet CTA", "WARN", `facRows=${discFacRows.length}`);
      }

      await ctx.close();
    }

    // ------------------------------------------------------------------
    // CASE B: Wrong network (chainId 0x1 / Ethereum Mainnet)
    // ------------------------------------------------------------------
    console.log("\n=== CASE B: Wrong Network (chainId 0x1) ===");
    {
      const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
      await ctx.addInitScript(makeMockProviderScript({ address: LENDER_ADDR, chainIdHex: "0x1" }));
      const page = await ctx.newPage();
      attachListeners(page, "case-b-wrong-chain");

      await page.goto(BASE_URL, { waitUntil: "networkidle", timeout: 30_000 });
      await waitForFacilities(page);

      await page.locator("header").getByRole("button", { name: "Connect wallet" }).click();
      await page.waitForTimeout(1200);

      const alertText = await page.locator('[role="alert"]').allInnerTexts();
      const alertJoined = alertText.join(" | ").trim();
      if (/wrong network/i.test(alertJoined) && /97/.test(alertJoined)) {
        record("Case B: Wrong Network banner appears on chainId 1", "PASS", alertJoined.slice(0, 120));
      } else {
        record("Case B: Wrong Network banner appears on chainId 1", "FAIL", `Alert text: "${alertJoined}"`);
      }

      const switchBtn = page.locator('[role="alert"]').getByRole("button", { name: /switch to bsc testnet|switch network/i });
      if ((await switchBtn.count()) > 0) {
        await switchBtn.click();
        await page.waitForTimeout(900);
        const calls = await page.evaluate(() => window.__mockEthCalls || []);
        const switchCall = calls.find((c) => c.method === "wallet_switchEthereumChain");
        if (switchCall && switchCall.params?.[0]?.chainId?.toLowerCase() === "0x61") {
          record(
            "Case B: Switch network triggers wallet_switchEthereumChain(0x61)",
            "PASS",
            JSON.stringify(switchCall.params)
          );
        } else {
          record(
            "Case B: Switch network triggers wallet_switchEthereumChain(0x61)",
            "FAIL",
            `Calls observed: ${JSON.stringify(calls)}`
          );
        }
      } else {
        record("Case B: Switch network button inside alert banner", "FAIL", "Button not found");
      }

      await ctx.close();
    }

    // ------------------------------------------------------------------
    // CASE C: Connected on BSC Testnet 97 as Non-Issuer Lender
    // ------------------------------------------------------------------
    console.log("\n=== CASE C: Connected on BSC Testnet 97 (Non-Issuer Lender) ===");
    {
      const ctx = await browser.newContext({
        viewport: { width: 1280, height: 800 },
        permissions: ["clipboard-read", "clipboard-write"],
      });
      await ctx.addInitScript(makeMockProviderScript({ address: LENDER_ADDR, chainIdHex: "0x61" }));
      const page = await ctx.newPage();
      attachListeners(page, "case-c-lender");

      await page.goto(BASE_URL, { waitUntil: "networkidle", timeout: 30_000 });
      await waitForFacilities(page);

      await page.locator("header").getByRole("button", { name: "Connect wallet" }).click();
      await page.waitForTimeout(1500);

      // Wallet chip renders
      const walletChip = page.locator("header").getByRole("button", { name: /copy wallet address/i });
      if ((await walletChip.count()) > 0) {
        const chipText = await walletChip.innerText();
        record("Case C: Wallet address chip renders", "PASS", chipText.trim());

        await walletChip.click();
        await page.waitForTimeout(300);
        const copiedText = await page.locator("header").getByText("Copied").count();
        if (copiedText > 0) {
          record("Case C: Clicking wallet chip copies address with 'Copied' feedback", "PASS");
        } else {
          record("Case C: Clicking wallet chip copies address with 'Copied' feedback", "FAIL", "No 'Copied' text");
        }
      } else {
        record("Case C: Wallet address chip renders", "FAIL", "Wallet chip not found after connect");
      }

      // Faucet & Shield modal opens & validates inputs
      await page.getByRole("button", { name: /faucet and shield/i }).click();
      await page.waitForTimeout(400);
      const modalVisible = await page.locator("dialog[open]").count();
      const faucetVisible = await page.locator("dialog[open]").getByText("BSC Testnet faucet").count();
      record(
        "Case C: Faucet & Shield modal shows BSC Testnet faucet when connected on 97",
        modalVisible > 0 && faucetVisible > 0 ? "PASS" : "FAIL",
        `modal=${modalVisible}, faucet=${faucetVisible}`
      );

      const shieldInput = page.locator("#shield-amount-input");
      for (const badVal of ["0", "-5", "abc"]) {
        await shieldInput.fill(badVal);
        await page.locator("dialog[open]").locator('button[type="submit"]').click();
        await page.waitForTimeout(150);
        const err = await page.locator("#shield-amount-error").innerText().catch(() => "");
        if (!err) {
          record(`Case C: Shield input rejects "${badVal}"`, "FAIL", "No validation error");
        } else {
          record(`Case C: Shield input rejects "${badVal}"`, "PASS", err);
        }
      }
      await page.getByRole("button", { name: "Close modal" }).click();
      await page.waitForTimeout(250);

      // Select Facility #0 (Open book) explicitly
      const fac0Btn = page.getByRole("button", { name: /#0|Facility 0|Open Book/i }).first();
      if ((await fac0Btn.count()) > 0) {
        await fac0Btn.click().catch(() => {});
        await page.waitForTimeout(400);
      }

      // Ensure Facility #0 is selected via filter tab "Open Book"
      const openFilter = page.getByRole("tab", { name: "Open Book" });
      if ((await openFilter.count()) > 0) {
        await openFilter.click();
        await page.waitForTimeout(400);
      }

      // Clear book in FHE must be DISABLED for non-issuer
      const clearBtn = page.getByRole("button", { name: "Clear book in FHE" });
      const clearDisabled = await clearBtn.isDisabled();
      record(
        "Case C: Clear book in FHE is DISABLED for non-issuer",
        clearDisabled ? "PASS" : "FAIL",
        `disabled=${clearDisabled}`
      );

      // Submit sealed ticket validates invalid inputs
      const amountInput = page.locator("#ticket-amount-input, input[id*='amount']").first();
      const submitBtn = page.getByRole("button", { name: /submit sealed ticket/i });
      if ((await amountInput.count()) > 0 && (await submitBtn.isEnabled())) {
        for (const badAmt of ["0", "-5", "99999999999", "abc"]) {
          await amountInput.fill(badAmt);
          await submitBtn.click();
          await page.waitForTimeout(150);
          const bodyErr = await page.locator("section form [id*='error'], section form p.text-status-danger").allInnerTexts();
          const msg = bodyErr.join(" | ").trim();
          record(
            `Case C: Ticket amount rejects "${badAmt}"`,
            msg ? "PASS" : "FAIL",
            msg || "No error shown"
          );
        }
      } else {
        record(
          "Case C: Ticket amount validation",
          "WARN",
          `Input count=${await amountInput.count()}, submitEnabled=${await submitBtn.isEnabled().catch(() => false)}`
        );
      }

      // Yield tranche buttons
      const trancheBtns = await page.locator("button").filter({ hasText: /^\d+\.\d+%$/ }).all();
      if (trancheBtns.length >= 5) {
        await trancheBtns[0].click();
        await trancheBtns[4].click();
        record("Case C: Yield tranche buttons (5 tiers) clickable", "PASS", `count=${trancheBtns.length}`);
      } else {
        record("Case C: Yield tranche buttons (5 tiers) clickable", "WARN", `found=${trancheBtns.length}`);
      }

      // Non-issuer has Draw down & Decrypt clearing totals DISABLED
      await page.getByRole("button", { name: /issuer controls/i }).click();
      await page.waitForTimeout(250);
      const drawDisabled = await page.getByRole("button", { name: "Draw down raised principal" }).isDisabled();
      const decryptDisabled = await page.getByRole("button", { name: "Decrypt clearing totals" }).isDisabled();
      record(
        "Case C: Non-issuer has Draw down & Decrypt clearing totals DISABLED",
        drawDisabled && decryptDisabled ? "PASS" : "FAIL",
        `drawDisabled=${drawDisabled}, decryptDisabled=${decryptDisabled}`
      );

      // Disconnect wallet button cleanly returns to Connect wallet
      const disconnectBtn = page.locator("header").getByRole("button", { name: "Disconnect wallet" });
      if ((await disconnectBtn.count()) > 0) {
        await disconnectBtn.click();
        await page.waitForTimeout(500);
        const reconnectVisible = (await page.locator("header").getByRole("button", { name: "Connect wallet" }).count()) > 0;
        record(
          "Case C: Disconnect wallet returns header to Connect wallet",
          reconnectVisible ? "PASS" : "FAIL",
          `reconnectVisible=${reconnectVisible}`
        );
      } else {
        record("Case C: Disconnect wallet button present", "FAIL", "Button not found");
      }

      await ctx.close();
    }

    // ------------------------------------------------------------------
    // CASE D: Connected on BSC Testnet 97 as Live Issuer
    // ------------------------------------------------------------------
    console.log("\n=== CASE D: Connected on BSC Testnet 97 (Live Issuer) ===");
    {
      const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
      await ctx.addInitScript(makeMockProviderScript({ address: ISSUER_ADDR, chainIdHex: "0x61" }));
      const page = await ctx.newPage();
      attachListeners(page, "case-d-issuer");

      await page.goto(BASE_URL, { waitUntil: "networkidle", timeout: 30_000 });
      await waitForFacilities(page);

      await page.locator("header").getByRole("button", { name: "Connect wallet" }).click();
      await page.waitForTimeout(1500);

      // Open Issuer controls
      await page.getByRole("button", { name: /issuer controls/i }).click();
      await page.waitForTimeout(300);

      const createFacBtn = page.getByRole("button", { name: "Create facility" });
      record("Case D: Issuer Create facility button enabled", (await createFacBtn.isEnabled()) ? "PASS" : "FAIL");

      // Open Create Facility modal & validate invalid inputs
      await createFacBtn.click();
      await page.waitForTimeout(300);
      const cfModalOpen = await page.locator("dialog[open]").count();
      record("Case D: Create facility modal opens", cfModalOpen > 0 ? "PASS" : "FAIL");

      if (cfModalOpen > 0) {
        const submitCf = page.locator("dialog[open]").locator('button[type="submit"]');
        // Empty name
        await page.locator("#cf-name").fill("   ");
        await submitCf.click();
        await page.waitForTimeout(150);
        const errName = await page.locator("dialog[open]").locator("p.text-status-danger").innerText().catch(() => "");
        record("Case D: CreateFacility rejects blank name", errName ? "PASS" : "FAIL", errName);

        // Reset name, bad target > 25M
        await page.locator("#cf-name").fill("QA Stress Note");
        await page.locator("#cf-target").fill("30000000");
        await submitCf.click();
        await page.waitForTimeout(150);
        const errTarget = await page.locator("dialog[open]").locator("p.text-status-danger").innerText().catch(() => "");
        record("Case D: CreateFacility rejects target > $25M", errTarget ? "PASS" : "FAIL", errTarget);

        // Reset target, bad APR > 20%
        await page.locator("#cf-target").fill("100000");
        await page.locator("#cf-max-apr").fill("25");
        await submitCf.click();
        await page.waitForTimeout(150);
        const errApr = await page.locator("dialog[open]").locator("p.text-status-danger").innerText().catch(() => "");
        record("Case D: CreateFacility rejects max APR > 20%", errApr ? "PASS" : "FAIL", errApr);

        // Reset APR, bad unsorted tiers
        await page.locator("#cf-max-apr").fill("9.0");
        await page.locator("#cf-tiers").fill("6, 9, 7, 10, 12");
        await submitCf.click();
        await page.waitForTimeout(150);
        const errTiers = await page.locator("dialog[open]").locator("p.text-status-danger").innerText().catch(() => "");
        record("Case D: CreateFacility rejects unsorted tiers", errTiers ? "PASS" : "FAIL", errTiers);

        // Reset tiers, bad closeHours = 0 and 9999
        await page.locator("#cf-tiers").fill("6.0, 7.5, 9.0, 10.5, 12.0");
        await page.locator("#cf-close").fill("0");
        await page.evaluate(() => {
          const form = document.querySelector("dialog[open] form");
          if (form) form.noValidate = true;
        });
        await submitCf.click();
        await page.waitForTimeout(150);
        const errClose0 = await page.locator("dialog[open]").locator("p.text-status-danger").innerText().catch(() => "");
        record("Case D: CreateFacility rejects closeHours=0 with inline error", errClose0 ? "PASS" : "FAIL", errClose0 || "No inline error");

        await page.locator("#cf-close").fill("9999");
        await submitCf.click();
        await page.waitForTimeout(150);
        const errCloseHigh = await page.locator("dialog[open]").locator("p.text-status-danger").innerText().catch(() => "");
        record("Case D: CreateFacility rejects closeHours=9999 with inline error", errCloseHigh ? "PASS" : "FAIL", errCloseHigh || "No inline error");

        await page.getByRole("button", { name: "Close modal" }).click();
        await page.waitForTimeout(250);
      }

      // Filter chips (role="tab") & facility switching (#0 <-> #1)
      for (const filterLabel of ["All Facilities", "Open Book", "Cleared / Active", "Repaid"]) {
        const tab = page.getByRole("tab", { name: filterLabel });
        if ((await tab.count()) > 0) {
          await tab.click({ timeout: 5_000 });
          await page.waitForTimeout(250);
          const selected = await tab.getAttribute("aria-selected");
          record(`Case D: Filter chip "${filterLabel}" selects`, selected === "true" ? "PASS" : "FAIL", `aria-selected=${selected}`);
        } else {
          record(`Case D: Filter chip "${filterLabel}" selects`, "FAIL", "Tab not found");
        }
      }
      await page.getByRole("tab", { name: "All Facilities" }).click({ timeout: 5_000 });
      await page.waitForTimeout(300);

      // Switch between facility rows inside credit directory (exclude filter tabs)
      const facItems = await page.locator('section[aria-labelledby="facilities-heading"] button:not([role="tab"])').all();
      const firstTitle = await page.locator("#desk-facility-title").innerText().catch(() => "");
      if (facItems.length >= 2) {
        await facItems[1].click({ timeout: 5_000 });
        await page.waitForTimeout(400);
        const secondTitle = await page.locator("#desk-facility-title").innerText().catch(() => "");
        record(
          "Case D: Switching facilities (#0 <-> #1) updates desk title cleanly",
          secondTitle && secondTitle !== firstTitle ? "PASS" : "FAIL",
          `"${firstTitle}" -> "${secondTitle}"`
        );
      } else {
        record("Case D: Multiple live facilities in directory", "WARN", `found=${facItems.length}`);
      }

      await ctx.close();
    }

    // ------------------------------------------------------------------
    // CASE E: Theme toggle, / <-> /proof navigation, 3-perspective switcher, Relayer verify, Mobile 390x844
    // ------------------------------------------------------------------
    console.log("\n=== CASE E: Theme, /proof, Live Relayer & Mobile Responsive ===");
    {
      const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
      const page = await ctx.newPage();
      attachListeners(page, "case-e-ui");

      await page.goto(BASE_URL, { waitUntil: "networkidle", timeout: 30_000 });
      await waitForFacilities(page);

      // Theme toggle
      const initialTheme = await page.evaluate(() => document.documentElement.getAttribute("data-theme") || "light");
      await page.getByRole("button", { name: /switch to (dark|light) theme/i }).click();
      await page.waitForTimeout(250);
      const toggledTheme = await page.evaluate(() => document.documentElement.getAttribute("data-theme"));
      await page.getByRole("button", { name: /switch to (dark|light) theme/i }).click();
      await page.waitForTimeout(250);
      const backTheme = await page.evaluate(() => document.documentElement.getAttribute("data-theme"));
      record(
        "Case E: Theme toggle switches light <-> dark",
        toggledTheme !== initialTheme && backTheme === initialTheme ? "PASS" : "FAIL",
        `${initialTheme} -> ${toggledTheme} -> ${backTheme}`
      );

      // Navigate / -> /proof
      await page.locator("header nav").first().getByRole("link", { name: /verification \/ proof/i }).click();
      await page.waitForURL("**/proof", { timeout: 15_000 });
      await page.waitForTimeout(1000);
      record("Case E: Navigate / -> /proof", "PASS", page.url());

      // 3-perspective switcher
      for (const tabName of ["Public BscScan View", "Local EIP-712 View", "Auditor View"]) {
        const tab = page.getByRole("tab", { name: new RegExp(tabName, "i") });
        await tab.click();
        await page.waitForTimeout(200);
        const selected = await tab.getAttribute("aria-selected");
        record(
          `Case E: /proof tab "${tabName}" selects cleanly`,
          selected === "true" ? "PASS" : "FAIL",
          `aria-selected=${selected}`
        );
      }

      // Live Verify live via Relayer button
      const relayerBtn = page.getByRole("button", { name: /verify live via relayer/i });
      if ((await relayerBtn.count()) > 0) {
        await relayerBtn.click();
        // Wait up to 20s for Zama relayer response or notice
        await page.waitForTimeout(12_000);
        const statusTexts = await page.locator('[role="status"]').allInnerTexts();
        const bodyHasTrue = await page.getByText(/repaidFlag.*true|Verified:\s*true/i).count();
        record(
          "Case E: Live Verify via Relayer executes",
          bodyHasTrue > 0 || statusTexts.some((t) => /true|verified/i.test(t)) ? "PASS" : "WARN",
          statusTexts.join(" | ").slice(0, 180) || `bodyHasTrue=${bodyHasTrue}`
        );
      } else {
        record("Case E: Verify live via Relayer button exists", "FAIL", "Button not found");
      }

      // Navigate back /proof -> /
      await page.locator("header nav").first().getByRole("link", { name: /bookbuilding desk/i }).click();
      await page.waitForURL(`${BASE_URL}/`, { timeout: 15_000 });
      record("Case E: Navigate /proof -> /", "PASS", page.url());

      // Mobile 390x844 horizontal overflow check on / and /proof
      await page.setViewportSize({ width: 390, height: 844 });
      await page.waitForTimeout(400);
      const overflowHome = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth
      );
      record(
        "Case E: Mobile 390x844 zero horizontal overflow on /",
        overflowHome <= 1 ? "PASS" : "FAIL",
        `overflow=${overflowHome}px`
      );

      await page.goto(`${BASE_URL}/proof`, { waitUntil: "networkidle", timeout: 30_000 });
      await page.waitForTimeout(600);
      const overflowProof = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth
      );
      record(
        "Case E: Mobile 390x844 zero horizontal overflow on /proof",
        overflowProof <= 1 ? "PASS" : "FAIL",
        `overflow=${overflowProof}px`
      );

      await ctx.close();
    }
  } finally {
    await browser.close();
  }

  console.log("\n=== SUMMARY ===");
  const passCount = results.filter((r) => r.status === "PASS").length;
  const warnCount = results.filter((r) => r.status === "WARN").length;
  const failCount = results.filter((r) => r.status === "FAIL").length;
  console.log(`PASS=${passCount} WARN=${warnCount} FAIL=${failCount}`);
  console.log(`CONSOLE_ISSUES=${consoleIssues.length}`);
  console.log(`PAGE_ERRORS=${pageErrors.length}`);
  console.log(`NETWORK_5XX=${networkErrors.length}`);

  if (consoleIssues.length > 0) {
    console.log("\n--- Console Errors / Hydration Warnings ---");
    for (const c of consoleIssues.slice(0, 20)) {
      console.log(`[${c.label}] ${c.type}: ${c.text.slice(0, 300)}`);
    }
  }
  if (pageErrors.length > 0) {
    console.log("\n--- Uncaught Page Errors ---");
    for (const p of pageErrors) {
      console.log(`[${p.label}] ${p.error}`);
    }
  }
  if (networkErrors.length > 0) {
    console.log("\n--- Network 5xx Responses ---");
    for (const n of networkErrors) {
      console.log(`[${n.label}] ${n.status} ${n.url}`);
    }
  }

  assert.equal(pageErrors.length, 0, "Uncaught page errors detected");
  process.exit(failCount > 0 ? 1 : 0);
}

main().catch((err) => {
  console.error("E2E runner fatal:", err);
  process.exit(1);
});
