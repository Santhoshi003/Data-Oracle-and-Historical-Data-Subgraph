// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

interface LinkTokenInterface {
    function balanceOf(address account) external view returns (uint256);
    function transfer(address to, uint256 value) external returns (bool);
    function transferAndCall(address to, uint256 value, bytes calldata data) external returns (bool);
}