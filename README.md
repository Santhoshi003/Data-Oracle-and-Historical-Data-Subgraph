# Decentralized Weather Oracle

This project demonstrates a Chainlink-style weather request/fulfillment flow, event-driven on-chain storage, a The Graph subgraph, and a React wallet client.

## Project layout

- `contracts/WeatherOracle.sol`: request tracking, LINK payment, callback authorization, JSON parsing, and report events.
- `contracts/MockOracle.sol` and `contracts/LinkToken.sol`: deterministic local Chainlink test fixtures.
- `scripts/deploy.js`: environment-driven deployment script.
- `test/WeatherOracle.test.js`: request, LINK funding, event, fulfillment, parsing, duplicate, and access-control tests.
- `subgraph/`: schema, ABI, mapping, and Graph CLI metadata.
- `frontend/`: Vite/React wallet client and historical report query.
- `ARCHITECTURE.md` and `SECURITY.md`: design and self-audit notes.
- `QUESTIONNAIRE.md`: implementation-accurate answers to the evaluation questions.

## Requirements

- Node.js 18 or newer
- npm
- MetaMask for browser interaction
- Docker Desktop for the local node option
- The Graph CLI for subgraph deployment

## Install and test

```bash
npm install
npm test
cd frontend
npm install
npm run build
```

The local tests deploy `LinkToken`, `MockOracle`, and `WeatherOracle`, fund the contract with LINK, and simulate the oracle callback. The contract expects an adapter response like:

```json
{"temperature":22,"description":"clear sky"}
```

## Local network

Copy `.env.example` to `.env`, then start a Hardhat node:

```bash
docker compose up --build
```

In another terminal, deploy a local fixture configuration. For a local run, use the deployed `LinkToken` and `MockOracle` addresses printed by a fixture deployment or the test setup. The public deployment script is intended for configured testnets and requires `LINK_TOKEN_ADDRESS`, `CHAINLINK_ORACLE_ADDRESS`, `CHAINLINK_JOB_ID`, and `CHAINLINK_FEE`.

## Testnet deployment

1. Fund the deployer with testnet ETH and LINK.
2. Set `ALCHEMY_API_KEY` and `PRIVATE_KEY` in `.env`.
3. Set the LINK token, Chainlink oracle, 32-byte job ID, and fee for the same network.
4. Deploy:

```bash
npx hardhat run scripts/deploy.js --network sepolia
```

5. Fund the deployed `WeatherOracle` address with at least the configured LINK fee before requesting weather.
6. Set `VITE_WEATHER_ORACLE_ADDRESS` and `VITE_SUBGRAPH_URL` in `frontend/.env`.

Never commit `.env`, private keys, API keys, or funded deployment addresses that should remain private.

## Subgraph

The checked-in ABI and mapping are ready for code generation. Set the deployed address and start block in `subgraph/subgraph.yaml`, then run:

```bash
cd subgraph
npm install
npx graph codegen
npx graph build
npx graph auth --product hosted-service <DEPLOY_KEY>
npx graph deploy --product hosted-service <SUBGRAPH_SLUG>
```

For newer Studio deployments, replace the final two commands with the Studio authentication and deploy commands from the target subgraph dashboard. Copy the resulting GraphQL endpoint into `VITE_SUBGRAPH_URL`.

The indexed query is:

```graphql
query {
  weatherReports(orderBy: timestamp, orderDirection: desc, first: 20) {
    id city temperature description timestamp requester
  }
}
```

## Frontend

```bash
cd frontend
npm run dev
```

Connect MetaMask on the configured network, enter a city, and submit. The UI displays the account, network, ETH balance, transaction hash/status, and reports returned by the subgraph. A live Chainlink adapter must fulfill the request before a new report appears.

## Configuration

See `.env.example` for all root and frontend values. `CHAINLINK_JOB_ID` may be a 32-byte hex value or a short text job ID for local/test fixtures. The contract does not store weather API keys; those belong in the Chainlink external adapter configuration.

## Known integration boundary

The local test environment uses `MockOracle` because a real Chainlink node and external adapter are network-specific. The local compatibility client preserves the request payload and callback authorization needed by the tests. For a public network, use the official Chainlink client version supported by the selected oracle and verify the adapter returns the documented JSON shape.
