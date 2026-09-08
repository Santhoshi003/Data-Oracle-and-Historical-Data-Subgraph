# Architecture

## Data flow

1. A wallet calls `requestWeather(city)` on `WeatherOracle`.
2. The contract stores the requester and city, then pays the configured Chainlink oracle in LINK using `transferAndCall`.
3. The authorized oracle calls `fulfill(requestId, weatherData)` with a compact JSON payload containing integer `temperature` and string `description` fields.
4. The contract parses the payload, stores the report, and emits `WeatherReported`.
5. The Graph mapping uses `requestId` as the stable entity ID and indexes the report for GraphQL queries.
6. The React client polls the subgraph and renders historical reports.

## Contract decisions

- Pending requests retain city and requester data so the callback does not trust user-controlled callback parameters.
- `recordChainlinkFulfillment` restricts callbacks to the configured oracle.
- LINK fee, oracle, token, and job ID are owner-controlled configuration.
- The callback is guarded against unknown and repeated request IDs.
- The local Chainlink client shim exists because the current Chainlink npm package no longer ships the legacy `ChainlinkClient` source path used by this educational pattern. It preserves the standard request payload and callback authorization used by the mock and can be replaced with the official client for a target network integration.

## Indexing decisions

`WeatherReport` is immutable and keyed by the request ID. The mapping loads the entity before saving, making replayed events idempotent. `requester` is indexed on-chain in `WeatherReported` and retained in the entity for filtering and display.

## Local limitations

A real Chainlink node or external adapter is required for live weather data. The included `MockOracle` exercises the request/fulfillment lifecycle locally. The public deployment must use a compatible Chainlink oracle, job ID, LINK token, and adapter response format.
