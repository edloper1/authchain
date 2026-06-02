/**
 * Despliega IdentityAuth y registra la wallet del deployer.
 *
 * Uso:
 *   Local:   npx hardhat run scripts/deploy.js --network localhost
 *   Sepolia: npx hardhat run scripts/deploy.js --network sepolia
 *
 * Actualiza CONTRACT_ADDRESS en .env automaticamente.
 */

const hre = require("hardhat");
const path = require("path");
const fs = require("fs");

async function main() {
  const network = hre.network.name;
  const [deployer] = await hre.ethers.getSigners();

  const balance = await hre.ethers.provider.getBalance(deployer.address);
  console.log(`\nRed:      ${network}`);
  console.log(`Deployer: ${deployer.address}`);
  console.log(`Balance:  ${hre.ethers.formatEther(balance)} ETH`);

  if (balance === 0n && network !== "localhost") {
    console.error("\n✗ Balance cero. Necesitas ETH de prueba en Sepolia.");
    console.error("  Faucet: https://sepoliafaucet.com");
    process.exit(1);
  }

  console.log("\nDesplegando IdentityAuth...");
  const IdentityAuth = await hre.ethers.getContractFactory("IdentityAuth");
  // El deployer actúa como relayer inicial (puede cambiarse después con setRelayer)
  const contract = await IdentityAuth.deploy(deployer.address);
  await contract.waitForDeployment();
  const contractAddress = await contract.getAddress();
  console.log(`✓ Contrato desplegado en: ${contractAddress}`);

  console.log("\nRegistrando wallet del deployer...");
  const tx = await contract.registerIdentity();
  await tx.wait();
  console.log(`✓ Wallet registrada: ${deployer.address}`);

  updateEnv("CONTRACT_ADDRESS", contractAddress);

  if (network === "sepolia") {
    console.log(`\nEtherscan: https://sepolia.etherscan.io/address/${contractAddress}`);
  }

  console.log("\nPara registrar wallets adicionales:");
  console.log("  npx hardhat run scripts/register.js --network", network);
  console.log("\nPara verificar una wallet:");
  console.log("  npx hardhat run scripts/check.js --network", network);
}

function updateEnv(key, value) {
  const envPath = path.join(__dirname, "..", ".env");
  if (!fs.existsSync(envPath)) return;

  let content = fs.readFileSync(envPath, "utf8");
  const regex = new RegExp(`^${key}=.*`, "m");
  if (regex.test(content)) {
    content = content.replace(regex, `${key}=${value}`);
  } else {
    content += `\n${key}=${value}`;
  }
  fs.writeFileSync(envPath, content);
  console.log(`✓ .env actualizado: ${key}=${value}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
