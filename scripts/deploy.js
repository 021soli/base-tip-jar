const hre = require('hardhat');

// Smallest tip the jar accepts. Change before deploying (you can also change it later).
const MIN_TIP = hre.ethers.parseEther('0.0001');

async function main() {
  const [deployer] = await hre.ethers.getSigners();
  console.log(`Deploying TipJar on ${hre.network.name} from ${deployer.address}`);

  const TipJar = await hre.ethers.getContractFactory('TipJar');
  const jar = await TipJar.deploy(deployer.address, MIN_TIP);
  await jar.waitForDeployment();

  const address = await jar.getAddress();
  const receipt = await jar.deploymentTransaction().wait();
  console.log('TipJar deployed to:', address);
  console.log('Deployed in block:', receipt.blockNumber);
  console.log('\n1. In frontend/index.html set CONTRACT_ADDRESS to the address above');
  console.log(`   and START_BLOCK to ${receipt.blockNumber}`);
  console.log('2. Verify on BaseScan:');
  console.log(`   npx hardhat verify --network ${hre.network.name} ${address} ${deployer.address} ${MIN_TIP}`);
}

main().catch((err) => { console.error(err); process.exitCode = 1; });
