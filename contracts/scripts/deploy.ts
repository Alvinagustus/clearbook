import { ethers, network, run } from "hardhat";
import * as fs from "fs";
import * as path from "path";

const DEFAULT_CUSDC_BSC_TESTNET = "0xbD875FBC6048461f703691793049Da082CeF9e78";

async function main() {
  const [deployer] = await ethers.getSigners();
  if (!deployer) {
    throw new Error("No deployer account configured. Set DEPLOYER_PRIVATE_KEY in contracts/.env.");
  }

  const settlementToken = process.env.CUSDC_MOCK_ADDRESS || DEFAULT_CUSDC_BSC_TESTNET;
  const balance = await ethers.provider.getBalance(deployer.address);
  console.log(`Network: ${network.name} (chainId=${network.config.chainId})`);
  console.log(`Deployer: ${deployer.address}`);
  console.log(`Deployer balance: ${ethers.formatEther(balance)} tBNB`);
  console.log(`Settlement token: ${settlementToken}`);

  const factory = await ethers.getContractFactory("ClearBook");
  const clearBook = await factory.deploy(settlementToken);
  await clearBook.waitForDeployment();

  const clearBookAddress = await clearBook.getAddress();
  const deployTx = clearBook.deploymentTransaction();
  const deployReceipt = deployTx ? await deployTx.wait() : null;
  console.log(`ClearBook deployed: ${clearBookAddress}`);
  console.log(`Deploy tx: ${deployTx?.hash}`);
  console.log(`Block number: ${deployReceipt?.blockNumber}`);

  const artifact = JSON.parse(
    fs.readFileSync(
      path.resolve(__dirname, "../artifacts/contracts/ClearBook.sol/ClearBook.json"),
      "utf8"
    )
  );

  // Save deployment manifest in contracts/deployments/<network>.json
  const deploymentsDir = path.resolve(__dirname, "../deployments");
  fs.mkdirSync(deploymentsDir, { recursive: true });
  const manifest = {
    network: network.name,
    chainId: Number(network.config.chainId || 97),
    clearBookAddress,
    settlementToken,
    deployer: deployer.address,
    deployTxHash: deployTx?.hash || null,
    blockNumber: deployReceipt?.blockNumber || null,
    deployedAt: new Date().toISOString(),
    abi: artifact.abi,
  };
  fs.writeFileSync(
    path.join(deploymentsDir, `${network.name}.json`),
    JSON.stringify(manifest, null, 2) + "\n"
  );

  // Export ABI + address for web/ (only ClearBook.abi.ts and addresses.ts)
  const webContractsDir = path.resolve(__dirname, "../../web/src/lib/contracts");
  fs.mkdirSync(webContractsDir, { recursive: true });

  fs.writeFileSync(
    path.join(webContractsDir, "ClearBook.abi.ts"),
    `export const CLEARBOOK_ABI = ${JSON.stringify(artifact.abi, null, 2)} as const;\n`
  );

  fs.writeFileSync(
    path.join(webContractsDir, "addresses.ts"),
    `export const CHAIN_ID = ${Number(network.config.chainId || 97)} as const;\n` +
      `export const CLEARBOOK_ADDRESS = "${clearBookAddress}" as const;\n` +
      `export const CUSDC_ADDRESS = "${settlementToken}" as const;\n`
  );

  console.log(`Saved deployment manifest to ${deploymentsDir}/${network.name}.json`);
  console.log(`Exported ABI and addresses to ${webContractsDir}`);

  if (network.config.chainId === 97) {
    console.log("Waiting 15s before Sourcify/BscScan verification...");
    await new Promise((r) => setTimeout(r, 15000));
    try {
      await run("verify:verify", {
        address: clearBookAddress,
        constructorArguments: [settlementToken],
      });
      console.log("Verification succeeded.");
    } catch (err) {
      console.warn("Verification warning:", err instanceof Error ? err.message : String(err));
    }
  }
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
