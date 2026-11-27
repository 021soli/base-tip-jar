// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Ownable, Ownable2Step} from "@openzeppelin/contracts/access/Ownable2Step.sol";

/// @title TipJar
/// @notice Anyone can send ETH with an optional short note. Only the owner can withdraw.
///         Every tip emits an event, so apps can show who tipped.
contract TipJar is Ownable2Step {
    uint256 public constant MAX_NOTE_LENGTH = 100; // bytes

    uint256 public minTip;       // smallest accepted tip, in wei
    uint256 public totalTipped;  // all-time ETH received through tips, in wei
    uint256 public tipCount;     // number of tips
    mapping(address => uint256) public tippedBy;

    event Tipped(address indexed from, uint256 amount, string note);
    event Withdrawn(address indexed to, uint256 amount);
    event MinTipChanged(uint256 newMinTip);

    error TipTooSmall(uint256 sent, uint256 min);
    error NoteTooLong(uint256 length, uint256 max);
    error NothingToWithdraw();
    error WithdrawFailed();
    error RenounceDisabled();

    constructor(address owner_, uint256 minTip_) Ownable(owner_) {
        minTip = minTip_;
    }

    /// @notice Send a tip with a short note. Send ETH along with the call.
    function tip(string calldata note) external payable {
        uint256 length = bytes(note).length;
        if (length > MAX_NOTE_LENGTH) revert NoteTooLong(length, MAX_NOTE_LENGTH);
        _record(note);
    }

    /// @notice A plain ETH transfer also counts as a tip, with no note.
    receive() external payable {
        _record("");
    }

    function _record(string memory note) private {
        if (msg.value == 0 || msg.value < minTip) revert TipTooSmall(msg.value, minTip);

        totalTipped += msg.value;
        tipCount += 1;
        tippedBy[msg.sender] += msg.value;
        emit Tipped(msg.sender, msg.value, note);
    }

    /// @notice Send everything in the jar to the owner.
    function withdraw() external onlyOwner {
        uint256 amount = address(this).balance;
        if (amount == 0) revert NothingToWithdraw();

        address to = owner();
        emit Withdrawn(to, amount);
        (bool ok, ) = to.call{value: amount}("");
        if (!ok) revert WithdrawFailed();
    }

    function setMinTip(uint256 newMinTip) external onlyOwner {
        minTip = newMinTip;
        emit MinTipChanged(newMinTip);
    }

    /// @notice Everything a UI needs in one call.
    function stats() external view returns (uint256 total, uint256 count, uint256 balance) {
        return (totalTipped, tipCount, address(this).balance);
    }

    /// @dev Disabled: renouncing would lock the jar's ETH forever.
    function renounceOwnership() public pure override {
        revert RenounceDisabled();
    }
}
