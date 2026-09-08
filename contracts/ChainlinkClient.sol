// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "@chainlink/contracts/src/v0.8/shared/interfaces/LinkTokenInterface.sol";

library Chainlink {
    struct Request {
        bytes32 id;
        address callbackAddress;
        bytes4 callbackFunctionId;
        bytes data;
    }

    function add(Request memory request, string memory key, string memory value) internal pure {
        request.data = abi.encode(request.data, key, value);
    }
}

abstract contract ChainlinkClient {
    LinkTokenInterface private linkToken;
    address private chainlinkOracle;
    uint256 private requestNonce;

    function setChainlinkToken(address token) internal {
        require(token != address(0), "ChainlinkClient: token is zero");
        linkToken = LinkTokenInterface(token);
    }

    function setChainlinkOracleInternal(address oracle) internal {
        require(oracle != address(0), "ChainlinkClient: oracle is zero");
        chainlinkOracle = oracle;
    }

    function setOracle(address oracle) internal {
        setChainlinkOracleInternal(oracle);
    }

    function buildChainlinkRequest(
        bytes32 jobId,
        address callbackAddress,
        bytes4 callbackFunctionId
    ) internal pure returns (Chainlink.Request memory request) {
        request.id = jobId;
        request.callbackAddress = callbackAddress;
        request.callbackFunctionId = callbackFunctionId;
    }

    function sendChainlinkRequestTo(
        address oracle,
        Chainlink.Request memory request,
        uint256 payment
    ) internal returns (bytes32 requestId) {
        requestNonce++;
        requestId = keccak256(abi.encodePacked(address(this), requestNonce));
        bytes memory payload = abi.encodeWithSignature(
            "oracleRequest(address,uint256,bytes32,address,bytes4,uint256,uint256,bytes)",
            address(this),
            payment,
            request.id,
            request.callbackAddress,
            request.callbackFunctionId,
            requestNonce,
            uint256(1),
            request.data
        );
        require(linkToken.transferAndCall(oracle, payment, payload), "ChainlinkClient: LINK transfer failed");
    }

    function sendChainlinkRequest(
        Chainlink.Request memory request,
        uint256 payment
    ) internal returns (bytes32 requestId) {
        requestId = sendChainlinkRequestTo(chainlinkOracle, request, payment);
    }

    modifier recordChainlinkFulfillment(bytes32) {
        require(msg.sender == chainlinkOracle, "ChainlinkClient: unauthorized oracle");
        _;
    }
}