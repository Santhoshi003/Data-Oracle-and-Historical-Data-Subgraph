const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("WeatherOracle", function () {
  let linkToken;
  let mockOracle;
  let weatherOracle;
  let owner;
  let requester;
  const fee = ethers.parseUnits("0.1", 18);
  const jobIdString = "TEST_JOB_ID";

  beforeEach(async function () {
    [owner, requester] = await ethers.getSigners();

    const LinkToken = await ethers.getContractFactory("LinkToken");
    linkToken = await LinkToken.deploy();
    await linkToken.waitForDeployment();

    const MockOracle = await ethers.getContractFactory("MockOracle");
    mockOracle = await MockOracle.deploy(await linkToken.getAddress());
    await mockOracle.waitForDeployment();

    const WeatherOracle = await ethers.getContractFactory("WeatherOracle");
    weatherOracle = await WeatherOracle.deploy(
      await linkToken.getAddress(),
      await mockOracle.getAddress(),
      ethers.encodeBytes32String(jobIdString),
      fee
    );
    await weatherOracle.waitForDeployment();

    await linkToken.transfer(await weatherOracle.getAddress(), ethers.parseUnits("1", 18));
  });

  it("emits WeatherRequested when requestWeather is called", async function () {
    const tx = await weatherOracle.connect(requester).requestWeather("London");
    const receipt = await tx.wait();

    const event = receipt.logs
      .map((log) => weatherOracle.interface.parseLog(log))
      .find((parsed) => parsed && parsed.name === "WeatherRequested");
    expect(event.args.city).to.equal("London");
    expect(event.args.requester).to.equal(requester.address);
    expect(event.args.requestId).to.match(/^0x[0-9a-f]{64}$/);
  });

  it("stores a weather report after fulfill is called", async function () {
    const tx = await weatherOracle.connect(requester).requestWeather("Paris");
    const receipt = await tx.wait();
    const requestId = receipt.logs
      .map((log) => weatherOracle.interface.parseLog(log))
      .find((parsed) => parsed && parsed.name === "WeatherRequested").args.requestId;

    const weatherData = '{"temperature":22,"description":"clear sky"}';
    await mockOracle.fulfillOracleRequest(
      requestId,
      0,
      await weatherOracle.getAddress(),
      weatherOracle.interface.getFunction("fulfill").selector,
      0,
      0,
      ethers.toUtf8Bytes(weatherData)
    );

    const report = await weatherOracle.weatherReports(requestId);
    expect(report.city).to.equal("Paris");
    expect(report.temperature).to.equal(22n);
    expect(report.description).to.equal("clear sky");
    expect(report.requester).to.equal(requester.address);
    expect(report.timestamp).to.be.gt(0);
  });

  it("blocks non-owner from changing oracle configuration", async function () {
    await expect(weatherOracle.connect(requester).setJobId(ethers.encodeBytes32String("OTHER"))).to.be.revertedWith("Ownable: caller is not the owner");
  });

  it("rejects requests when the contract is not funded with enough LINK", async function () {
    const emptyOracle = await ethers.getContractFactory("WeatherOracle");
    const contract = await emptyOracle.deploy(
      await linkToken.getAddress(),
      await mockOracle.getAddress(),
      ethers.encodeBytes32String(jobIdString),
      fee
    );
    await contract.waitForDeployment();

    await expect(contract.requestWeather("Berlin")).to.be.revertedWith("WeatherOracle: insufficient LINK");
  });

  it("rejects malformed weather data and duplicate fulfillment", async function () {
    const tx = await weatherOracle.requestWeather("Tokyo");
    const receipt = await tx.wait();
    const requestId = receipt.logs
      .map((log) => weatherOracle.interface.parseLog(log))
      .find((parsed) => parsed && parsed.name === "WeatherRequested").args.requestId;
    const selector = weatherOracle.interface.getFunction("fulfill").selector;

    await expect(
      mockOracle.fulfillOracleRequest(
        requestId,
        0,
        await weatherOracle.getAddress(),
        selector,
        0,
        0,
        ethers.toUtf8Bytes('{"temperature":bad}')
      )
    ).to.be.revertedWith("MockOracle: callback failed");

    await mockOracle.fulfillOracleRequest(
      requestId,
      0,
      await weatherOracle.getAddress(),
      selector,
      0,
      0,
      ethers.toUtf8Bytes('{"temperature":18,"description":"clear"}')
    );
    await expect(
      weatherOracle.fulfill(requestId, '{"temperature":18,"description":"clear"}')
    ).to.be.revertedWith("ChainlinkClient: unauthorized oracle");
  });

  it("keeps request nonces unique for repeated requests", async function () {
    const first = await weatherOracle.connect(requester).requestWeather("Rome");
    const firstReceipt = await first.wait();
    const firstId = firstReceipt.logs
      .map((log) => weatherOracle.interface.parseLog(log))
      .find((parsed) => parsed && parsed.name === "WeatherRequested").args.requestId;

    const second = await weatherOracle.connect(requester).requestWeather("Rome");
    const secondReceipt = await second.wait();
    const secondId = secondReceipt.logs
      .map((log) => weatherOracle.interface.parseLog(log))
      .find((parsed) => parsed && parsed.name === "WeatherRequested").args.requestId;

    expect(firstId).to.not.equal(secondId);
    expect(await weatherOracle.requestNonces(requester.address)).to.equal(2n);
  });
});
