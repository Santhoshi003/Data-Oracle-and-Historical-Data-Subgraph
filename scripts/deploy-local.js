const hre = require("hardhat");

async function main() {
  const [deployer] = await hre.ethers.getSigners();
  const LinkToken = await hre.ethers.getContractFactory("LinkToken");
  const linkToken = await LinkToken.deploy();
  await linkToken.waitForDeployment();

  const MockOracle = await hre.ethers.getContractFactory("MockOracle");
  const mockOracle = await MockOracle.deploy(await linkToken.getAddress());
  await mockOracle.waitForDeployment();

  const WeatherOracle = await hre.ethers.getContractFactory("WeatherOracle");
  const weatherOracle = await WeatherOracle.deploy(
    await linkToken.getAddress(),
    await mockOracle.getAddress(),
    hre.ethers.encodeBytes32String("LOCAL_WEATHER_JOB"),
    hre.ethers.parseUnits("0.1", 18)
  );
  await weatherOracle.waitForDeployment();
  await (await linkToken.transfer(await weatherOracle.getAddress(), hre.ethers.parseUnits("10", 18))).wait();

  console.log(JSON.stringify({
    deployer: deployer.address,
    linkToken: await linkToken.getAddress(),
    mockOracle: await mockOracle.getAddress(),
    weatherOracle: await weatherOracle.getAddress()
  }, null, 2));
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
