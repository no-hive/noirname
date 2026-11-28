// SPDX-License-Identifier: Apache-2.0
pragma solidity 0.8.30;
import {IInbox} from "./NamePortal.sol";
// Unit-test fixtures only. The end-to-end suite uses the real Aztec Inbox.
contract TestInbox is IInbox {
    uint256 public index;
    function sendL2Message(L2Actor calldata recipient, bytes32 content, bytes32 secretHash)
        external returns (bytes32 leaf, uint256 messageIndex) {
        messageIndex=index++;
        leaf=bytes32(uint256(sha256(abi.encode(msg.sender,block.chainid,recipient,content,secretHash,messageIndex))) >> 8);
    }
}
contract TestRollup {
    IInbox public immutable inbox;
    constructor(IInbox _inbox){inbox=_inbox;}
    function getInbox() external view returns(IInbox){return inbox;}
    function getVersion() external pure returns(uint256){return 1;}
}
contract TestGovernance {
    address public immutable rollup;
    constructor(address _rollup){rollup=_rollup;}
    function getCanonicalRollup() external view returns(address){return rollup;}
}
