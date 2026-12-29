"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { WagmiProvider } from "wagmi";
import type { ZamaSDK } from "@zama-fhe/sdk";
import { wagmiConfig } from "@/lib/wagmi";
import type { FheStatus } from "@/types/clearbook";

interface ClearBookFheContextValue {
  sdk: ZamaSDK | null;
  fheStatus: FheStatus;
  fheError: string | null;
  retryFhe: () => void;
}

const ClearBookFheContext = createContext<ClearBookFheContextValue>({
  sdk: null,
  fheStatus: "loading",
  fheError: null,
  retryFhe: () => undefined,
});

export function useClearBookFhe(): ClearBookFheContextValue {
  return useContext(ClearBookFheContext);
}

const consoleLogger = {
  debug: () => undefined,
  info: (...args: unknown[]) => {
    if (process.env.NODE_ENV !== "production") console.info("[ClearBook FHE]", ...args);
  },
  warn: (...args: unknown[]) => console.warn("[ClearBook FHE]", ...args),
  error: (...args: unknown[]) => console.error("[ClearBook FHE]", ...args),
};

export function Providers({ children }: { children: ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 15_000,
            refetchOnWindowFocus: false,
            retry: 1,
          },
        },
      })
  );

  const [sdk, setSdk] = useState<ZamaSDK | null>(null);
  const [fheStatus, setFheStatus] = useState<FheStatus>("loading");
  const [fheError, setFheError] = useState<string | null>(null);
  const [initAttempt, setInitAttempt] = useState(0);
  const sdkRef = useRef<ZamaSDK | null>(null);

  const retryFhe = useCallback(() => {
    setInitAttempt((n) => n + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function initSdk() {
      setFheStatus("loading");
      setFheError(null);

      try {
        const [{ ZamaSDK: SdkCtor }, { bscTestnet }, { web }, { createConfig }] =
          await Promise.all([
            import("@zama-fhe/sdk"),
            import("@zama-fhe/sdk/chains"),
            import("@zama-fhe/sdk/web"),
            import("@zama-fhe/react-sdk/wagmi"),
          ]);

        if (cancelled) return;

        const isolated =
          typeof window !== "undefined" && Boolean(window.crossOriginIsolated);

        const zamaConfig = createConfig({
          wagmiConfig,
          chains: [bscTestnet],
          relayers: {
            [bscTestnet.id]: web({
              // Run TFHE encryption on main thread to avoid Next.js Webpack worker bundling hangs.
              offloadEncrypt: false,
              timeout: 60_000,
            }),
          },
          logger: consoleLogger,
        });

        // @zama-fhe/sdk@3.10.0 constructor takes config directly, not { config }.
        const instance = new SdkCtor(zamaConfig);
        sdkRef.current = instance;

        if (!cancelled) {
          setSdk(instance);
          setFheStatus(isolated ? "ready" : "single-thread");
        } else {
          instance.dispose();
        }
      } catch (err) {
        if (!cancelled) {
          const message =
            err instanceof Error
              ? err.message
              : "Failed to initialize Zama FHEVM SDK.";
          setFheError(message);
          setFheStatus("error");
          setSdk(null);
        }
      }
    }

    void initSdk();

    return () => {
      cancelled = true;
      if (sdkRef.current) {
        sdkRef.current.dispose();
        sdkRef.current = null;
      }
    };
  }, [initAttempt]);

  const fheValue = useMemo<ClearBookFheContextValue>(
    () => ({ sdk, fheStatus, fheError, retryFhe }),
    [sdk, fheStatus, fheError, retryFhe]
  );

  return (
    <WagmiProvider config={wagmiConfig}>
      <QueryClientProvider client={queryClient}>
        <ClearBookFheContext.Provider value={fheValue}>
          {children}
        </ClearBookFheContext.Provider>
      </QueryClientProvider>
    </WagmiProvider>
  );
}
