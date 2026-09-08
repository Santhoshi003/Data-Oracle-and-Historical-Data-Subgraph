const hre = require("hardhat");
require("dotenv").config();

function parseJobId(value) {
  if (!value) {
    throw new Error("CHAINLINK_JOB_ID is not set in .env");
  }
  if (value.startsWith("0x")) {
    if (value.length !== 66) {
      throw new Error("CHAINLINK_JOB_ID must be a 32-byte hex value");
    }
    return value;
  }
  return hre.ethers.utils.formatBytes32String(value);
}

async function main() {
  const linkToken = process.env.LINK_TOKEN_ADDRESS;
  const oracle = process.env.CHAINLINK_ORACLE_ADDRESS;
  const jobId = parseJobId(process.env.CHAINLINK_JOB_ID);
  const fee = hre.ethers.parseUnits(process.env.CHAINLINK_FEE || "0.1", 18);

  if (!linkToken || !oracle) {
    throw new Error("LINK_TOKEN_ADDRESS and CHAINLINK_ORACLE_ADDRESS must be set in .env");
  }

  const [deployer] = await hre.ethers.getSigners();
  console.log("Deploying with", deployer.address);

  const WeatherOracle = await hre.ethers.getContractFactory("WeatherOracle");
  const weatherOracle = await WeatherOracle.deploy(linkToken, oracle, jobId, fee);
  await weatherOracle.waitForDeployment();

  console.log("WeatherOracle deployed to:", await weatherOracle.getAddress());
  console.log("Job ID:", jobId);
  console.log("Oracle:", oracle);
  console.log("Link token:", linkToken);
  console.log("Fee (LINK):", hre.ethers.formatUnits(fee, 18));
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
