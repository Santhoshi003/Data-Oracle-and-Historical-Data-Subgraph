// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "@chainlink/contracts/src/v0.8/shared/interfaces/LinkTokenInterface.sol";

contract MockOracle {
    LinkTokenInterface public link;
    mapping(bytes32 => bool) public pendingRequests;

    event OracleRequest(bytes32 indexed requestId, address callbackAddr, bytes4 callbackFunctionId, bytes data);

    constructor(address linkAddress) {
        link = LinkTokenInterface(linkAddress);
    }

    function onTokenTransfer(address sender, uint256 amount, bytes calldata data) external {
        require(msg.sender == address(link), "MockOracle: only LINK token");
        require(data.length >= 4, "MockOracle: invalid request payload");
        (
            address requestSender,
            uint256 payment,
            bytes32 specId,
            address callbackAddr,
            bytes4 callbackFunctionId,
            uint256 nonce,
            uint256 version,
            bytes memory requestData
        ) = abi.decode(data[4:], (address, uint256, bytes32, address, bytes4, uint256, uint256, bytes));
        _recordRequest(requestSender, payment, specId, callbackAddr, callbackFunctionId, nonce, version, requestData);
    }

    function oracleRequest(
        address sender,
        uint256 payment,
        bytes32 specId,
        address callbackAddr,
        bytes4 callbackFunctionId,
        uint256 nonce,
        uint256 version,
        bytes calldata requestData
    ) external {
        require(msg.sender == address(link), "MockOracle: only LINK token");
        _recordRequest(sender, payment, specId, callbackAddr, callbackFunctionId, nonce, version, requestData);
    }

    function _recordRequest(
        address sender,
        uint256,
        bytes32,
        address callbackAddr,
        bytes4 callbackFunctionId,
        uint256 nonce,
        uint256,
        bytes memory requestData
    ) internal {
        bytes32 requestId = keccak256(abi.encodePacked(sender, nonce));
        pendingRequests[requestId] = true;
        emit OracleRequest(requestId, callbackAddr, callbackFunctionId, requestData);
    }

    function fulfillOracleRequest(
        bytes32 requestId,
        uint256 payment,
        address callbackAddr,
        bytes4 callbackFunctionId,
        uint256 expiration,
        uint256 dataVersion,
        bytes calldata data
    ) external {
        require(pendingRequests[requestId], "MockOracle: unknown request");
        delete pendingRequests[requestId];
        (bool success, ) = callbackAddr.call(abi.encodeWithSelector(callbackFunctionId, requestId, string(data)));
        require(success, "MockOracle: callback failed");
    }
}
