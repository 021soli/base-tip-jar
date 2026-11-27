// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

interface ITipJar {
    function withdraw() external;
}

/// Test helper: a contract that cannot receive ETH (no receive or fallback function).
contract RejectEther {
    function callWithdraw(address jar) external {
        ITipJar(jar).withdraw();
    }
}
