import { ethers, fhevm, network } from "hardhat";

const DEFAULT_CLEARBOOK = process.env.CLEARBOOK_ADDRESS || "";
const TIER_RATES: [number, number, number, number, number] = [600, 750, 900, 1050, 1200];

async function main() {
  if (!DEFAULT_CLEARBOOK) {
    throw new Error("Set CLEARBOOK_ADDRESS in contracts/.env before running seed-testnet.ts.");
  }

  const [issuer] = await ethers.getSigners();
  console.log(`Seeding live facility on ${network.name} as ${issuer.address}`);
  console.log(`ClearBook: ${DEFAULT_CLEARBOOK}`);

  const clearBook = await ethers.getContractAt("ClearBook", DEFAULT_CLEARBOOK, issuer);
  const now = Math.floor(Date.now() / 1000);
  const closeTime = now + 7 * 86400; // open 7 days for live demo submissions
  const gracePeriod = 86400; // 24 hours
  const tenorDays = 90;

  const targetPrincipal = 250_000n * 1_000_000n; // $250,000 (encrypted)
  const maxRateBps = 900; // 9.00% APR ceiling (encrypted)

  const encrypted = await fhevm
    .createEncryptedInput(DEFAULT_CLEARBOOK, issuer.address)
    .add64(targetPrincipal)
    .add16(maxRateBps)
    .encrypt();

  const tx = await clearBook.createFacility(
    "Atlas Logistics 90D Senior Facility",
    TIER_RATES,
    tenorDays,
    closeTime,
    gracePeriod,
    encrypted.handles[0],
    encrypted.handles[1],
    encrypted.inputProof
  );
  const receipt = await tx.wait();
  console.log(`Seeded facility tx: ${receipt?.hash}`);
  const count = await clearBook.facilityCount();
  console.log(`facilityCount: ${count.toString()} (latest facilityId: ${(count - 1n).toString()})`);
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
