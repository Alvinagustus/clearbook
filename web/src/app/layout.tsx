import type { Metadata, Viewport } from "next";
import { Crimson_Pro, Commissioner, Source_Code_Pro } from "next/font/google";
import { Providers } from "@/components/Providers";
import "./globals.css";

const crimsonPro = Crimson_Pro({
  subsets: ["latin"],
  weight: ["500", "600"],
  variable: "--font-serif",
  display: "swap",
});

const commissioner = Commissioner({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

const sourceCodePro = Source_Code_Pro({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "ClearBook | Private Corporate Lending on BNB Chain",
  description:
    "Companies raise fixed-term loans with private targets and rate caps. Lenders submit private offers settled on-chain on BNB Chain.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

/**
 * Restores stored Light/Dark theme synchronously before paint to avoid flash.
 * Defaults to Crisp Light Institutional unless the user switched to Dark Slate.
 */
const THEME_INIT_SCRIPT = `
(function () {
  try {
    var stored = localStorage.getItem("clearbook-theme");
    var theme = stored === "dark" || stored === "light" ? stored : "light";
    document.documentElement.setAttribute("data-theme", theme);
  } catch (e) {
    document.documentElement.setAttribute("data-theme", "light");
  }
})();
`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      data-theme="light"
      suppressHydrationWarning
      className={`${crimsonPro.variable} ${commissioner.variable} ${sourceCodePro.variable}`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="bg-bg-primary text-ink-primary font-sans antialiased">
        <a href="#main-content" className="skip-link">
          Skip to main content
        </a>
        <Providers>{children}</Providers>
        <div
          id="clearbook-live-region"
          role="status"
          aria-live="polite"
          className="sr-only"
        />
      </body>
    </html>
  );
}
