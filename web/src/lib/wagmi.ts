import { createConfig, fallback, http } from "wagmi";
import { bsc, bscTestnet } from "wagmi/chains";
import { injected } from "wagmi/connectors";
import {
  BSC_TESTNET_FALLBACK_RPC,
  BSC_TESTNET_PRIMARY_RPC,
} from "@/lib/contracts/addresses";

export const wagmiConfig = createConfig({
  chains: [bscTestnet, bsc],
  ssr: true,
  connectors: [injected()],
  transports: {
    [bscTestnet.id]: fallback([
      http(BSC_TESTNET_PRIMARY_RPC, { timeout: 12_000 }),
      http(BSC_TESTNET_FALLBACK_RPC, { timeout: 12_000 }),
    ]),
    [bsc.id]: http("https://bsc-dataseed.bnbchain.org", { timeout: 12_000 }),
  },
});

export { bsc, bscTestnet };
