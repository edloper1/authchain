/**
 * Verifica el estado de registro de una o varias wallets.
 *
 * Uso:
 *   # Verifica la wallet del deployer
 *   npx hardhat run scripts/check.js --network sepolia
 *
 *   # Verifica una direccion especifica
 *   CHECK_ADDRESS=0xTuDireccion npx hardhat run scripts/check.js --network sepolia
 *
 *   # Verifica todas las cuentas locales de Hardhat
 *   ALL_ACCOUNTS=true npx hardhat run scripts/check.js --network localhost
 */

const hre = require("hardhat");
require("dotenv").config();

async function main() {
  const network = hre.network.name;
  const contractAddress = process.env.CONTRACT_ADDRESS;

  if (!contractAddress || contractAddress === "0xYourIdentityAuthAddress") {
    console.error("✗ CONTRACT_ADDRESS no configurado en .env");
    process.exit(1);
  }

  const ABI = ["function isRegistered(address user) external view returns (bool)"];
  const contract = new hre.ethers.Contract(contractAddress, ABI, hre.ethers.provider);

  const addresses = await getTargetAddresses();

  console.log(`\nRed:      ${network}`);
  console.log(`Contrato: ${contractAddress}\n`);

  for (const address of addresses) {
    const registered = await contract.isRegistered(address);
    const icon = registered ? "✓" : "✗";
    const label = registered ? "registrada" : "NO registrada";
    console.log(`${icon} ${address}  →  ${label}`);
  }
}

async function getTargetAddresses() {
  if (process.env.CHECK_ADDRESS) {
    return [process.env.CHECK_ADDRESS];
  }
  if (process.env.ALL_ACCOUNTS === "true") {
    const signers = await hre.ethers.getSigners();
    return Promise.all(signers.map((s) => s.getAddress()));
  }
  const [deployer] = await hre.ethers.getSigners();
  return [await deployer.getAddress()];
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
