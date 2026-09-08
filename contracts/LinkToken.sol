// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";

contract LinkToken is ERC20 {
    constructor() ERC20("Chainlink Token", "LINK") {
        _mint(msg.sender, 1000000 * 10**18);
    }

    function transferAndCall(address to, uint256 value, bytes calldata data) external returns (bool) {
        require(transfer(to, value), "LinkToken: transfer failed");
        (bool success, ) = to.call(
            abi.encodeWithSelector(
                bytes4(keccak256("onTokenTransfer(address,uint256,bytes)")),
                msg.sender,
                value,
                data
            )
        );
        require(success, "LinkToken: onTokenTransfer failed");
        return true;
    }
}
