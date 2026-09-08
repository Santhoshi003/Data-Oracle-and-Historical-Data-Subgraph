# Questionnaire Responses

## Oracle design choices

`WeatherOracle` inherits from the repository's `ChainlinkClient` compatibility implementation and uses the official Chainlink `LinkTokenInterface` from `@chainlink/contracts`. `requestWeather` builds a `Chainlink.Request`, adds the city and adapter path fields, and calls `sendChainlinkRequest(request, fee)`. The contract must be funded with LINK before a request succeeds.

The local `MockOracle` implements the same LINK `transferAndCall` request shape for deterministic tests. A public deployment must replace it with a compatible Chainlink oracle and external adapter.

## Security vulnerabilities

`fulfill` is protected by `recordChainlinkFulfillment(requestId)`. The modifier checks that `msg.sender` is the configured oracle. The function then checks that the request exists and has not already been fulfilled. Tests cover a direct unauthorized call and malformed callback data.

Owner-only functions control the oracle address, job ID, fee, and withdrawals. A production deployment should transfer ownership to a multisig and monitor stale requests.

## Request ID collisions

The Chainlink client maintains a monotonic request nonce for every request. `WeatherOracle` also maintains `requestNonces[msg.sender]` as an auditable per-user counter. The generated Chainlink request ID includes the contract address and monotonic client nonce, so repeated requests from the same account for the same city cannot overwrite one another.

## Frontend/backend synchronization

Apollo Client uses `pollInterval: 5000` with `fetchPolicy: network-only` in `WeatherReportsList`. New `WeatherReported` entities become visible without a page reload after the subgraph indexes them.

## Subgraph indexing strategy

The mapping uses `requestId` as the stable entity ID. It loads an existing entity before saving, which makes replayed event handling idempotent. The entity stores city, integer temperature, description, timestamp, and requester.

## Gas optimization strategy

The contract stores only the pending request fields needed by the callback and one final report per request. The local JSON parser is retained because the assignment specifies a JSON-string callback, but production adapters should parse the weather provider response off-chain and return compact typed callback values. No loops over stored reports or on-chain historical queries are used.

## Production readiness next steps

Use the official Chainlink client package supported by the selected network, configure a real Any API external adapter, verify the adapter response schema, deploy the subgraph to Studio or Hosted Service, use a multisig owner, add stale-request monitoring, and publish the resulting GraphQL endpoint and deployed contract address in the submission metadata.
