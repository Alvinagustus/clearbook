import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        bg: {
          primary: "var(--bg-primary)",
          surface: "var(--bg-surface)",
          elevated: "var(--bg-elevated)",
          inset: "var(--bg-inset)",
        },
        ink: {
          primary: "var(--ink-primary)",
          secondary: "var(--ink-secondary)",
          muted: "var(--ink-muted)",
        },
        border: {
          subtle: "var(--border-subtle)",
          strong: "var(--border-strong)",
          control: "var(--border-control)",
        },
        accent: {
          DEFAULT: "var(--accent)",
          hover: "var(--accent-hover)",
          ink: "var(--accent-ink)",
          soft: "var(--accent-soft)",
        },
        brass: {
          DEFAULT: "var(--brass)",
          soft: "var(--brass-soft)",
        },
        solvency: {
          repaid: "var(--solvency-repaid)",
          "repaid-soft": "var(--solvency-repaid-soft)",
          default: "var(--solvency-default)",
          "default-soft": "var(--solvency-default-soft)",
        },
        status: {
          ok: "var(--status-ok)",
          "ok-soft": "var(--status-ok-soft)",
          warning: "var(--status-warning)",
          "warning-soft": "var(--status-warning-soft)",
          danger: "var(--status-danger)",
          "danger-soft": "var(--status-danger-soft)",
          info: "var(--status-info)",
          "info-soft": "var(--status-info-soft)",
        },
      },
      fontFamily: {
        serif: ["var(--font-cormorant)", "Georgia", "serif"],
        sans: ["var(--font-dm-sans)", "system-ui", "sans-serif"],
        mono: ["var(--font-ibm-plex-mono)", "ui-monospace", "monospace"],
      },
      boxShadow: {
        card: "var(--shadow-card)",
        popover: "var(--shadow-popover)",
      },
      maxWidth: {
        desk: "100%",
      },
      transitionTimingFunction: {
        clearbook: "var(--ease-out)",
      },
    },
  },
  plugins: [],
};

export default config;
