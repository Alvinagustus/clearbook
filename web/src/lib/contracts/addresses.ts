export const CHAIN_ID = 97 as const;
export const MAINNET_CHAIN_ID = 56 as const;

export const CLEARBOOK_ADDRESS = (
  process.env.NEXT_PUBLIC_CLEARBOOK_ADDRESS ??
  "0xaE7Af130cB8559b8EE6FE779a54EA6F46Ea79FBF"
) as `0x${string}`;

export const CUSDC_ADDRESS = (
  process.env.NEXT_PUBLIC_CUSDC_ADDRESS ??
  "0xbD875FBC6048461f703691793049Da082CeF9e78"
) as `0x${string}`;

export const USDC_MOCK_ADDRESS = (
  process.env.NEXT_PUBLIC_USDC_MOCK_ADDRESS ??
  "0xf468c93b4f9c5fc72698d0674b7c5c61ced124dc"
) as `0x${string}`;

export const BSC_TESTNET_PRIMARY_RPC =
  process.env.NEXT_PUBLIC_BSC_TESTNET_RPC ??
  "https://data-seed-prebsc-1-s1.bnbchain.org:8545";

export const BSC_TESTNET_FALLBACK_RPC =
  "https://bsc-testnet-rpc.publicnode.com";
