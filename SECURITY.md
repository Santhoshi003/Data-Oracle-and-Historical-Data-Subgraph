# Security Checklist

- [x] Only the configured Chainlink oracle can call `fulfill`.
- [x] Unknown request IDs are rejected.
- [x] A request can be fulfilled only once.
- [x] Oracle, job ID, and fee updates are owner-only.
- [x] Empty cities and invalid JSON fields revert.
- [x] LINK and ETH withdrawals are owner-only.
- [x] No external call is made after report state is written.
- [x] LINK funding is checked before a request is sent.

## Operational risks

- The owner must protect the deployment key because it controls the oracle and fee.
- The oracle adapter must validate API responses before returning them. The contract intentionally accepts only integer temperature values and a quoted description.
- The frontend must use environment variables for addresses and Graph endpoints; never commit private keys or API keys.
- A production deployment should use a multisig owner, rate limiting at the adapter, monitoring for stale requests, and a verified Chainlink client package for the selected network.
