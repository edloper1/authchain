/**
 * Registra una wallet en el contrato IdentityAuth.
 *
 * Uso:
 *   # Registra la wallet del deployer (DEPLOYER_PRIVATE_KEY en .env)
 *   npx hardhat run scripts/register.js --network sepolia
 *
 *   # Registra otra wallet usando su private key
 *   REGISTER_PRIVATE_KEY=0xTuClave npx hardhat run scripts/register.js --network sepolia
 *
 *   # En red local: registra varias cuentas de prueba de Hardhat
 *   ALL_ACCOUNTS=true npx hardhat run scripts/register.js --network localhost
 *
 * Nota: registerIdentity() usa msg.sender — cada wallet debe registrarse
 * a si misma. Para registrar una wallet necesitas su private key.
 */

const hre = require("hardhat");
require("dotenv").config();

async function main() {
  const network = hre.network.name;
  const contractAddress = process.env.CONTRACT_ADDRESS;

  if (!contractAddress || contractAddress === "0xYourIdentityAuthAddress") {
    console.error("✗ CONTRACT_ADDRESS no configurado en .env");
    console.error("  Ejecuta primero: npx hardhat run scripts/deploy.js --network", network);
    process.exit(1);
  }

  const IdentityAuth = await hre.ethers.getContractFactory("IdentityAuth");
  const contract = IdentityAuth.attach(contractAddress);

  const signers = process.env.ALL_ACCOUNTS === "true"
    ? await hre.ethers.getSigners()
    : await getTargetSigners();

  console.log(`\nRed:      ${network}`);
  console.log(`Contrato: ${contractAddress}`);
  console.log(`Wallets:  ${signers.length}\n`);

  for (const signer of signers) {
    const address = await signer.getAddress();
    const already = await contract.connect(signer).isRegistered(address);

    if (already) {
      console.log(`- ${address}  (ya registrada)`);
      continue;
    }

    try {
      const tx = await contract.connect(signer).registerIdentity();
      await tx.wait();
      console.log(`✓ ${address}  registrada`);
    } catch (err) {
      console.error(`✗ ${address}  error: ${err.message}`);
    }
  }
}

async function getTargetSigners() {
  if (process.env.IMPERSONATE_ADDRESS) {
    return [await impersonate(process.env.IMPERSONATE_ADDRESS)];
  }
  if (process.env.REGISTER_PRIVATE_KEY) {
    const wallet = new hre.ethers.Wallet(process.env.REGISTER_PRIVATE_KEY, hre.ethers.provider);
    return [wallet];
  }
  const [deployer] = await hre.ethers.getSigners();
  return [deployer];
}

async function impersonate(address) {
  await hre.network.provider.send("hardhat_setBalance", [
    address,
    "0xDE0B6B3A7640000", // 1 ETH para pagar el gas
  ]);
  await hre.network.provider.send("hardhat_impersonateAccount", [address]);
  return hre.ethers.getImpersonatedSigner(address);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
