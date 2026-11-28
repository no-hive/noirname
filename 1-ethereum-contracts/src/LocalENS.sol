// SPDX-License-Identifier: Apache-2.0
pragma solidity 0.8.30;

/// @dev Local chain fixtures only. Never deployed by deploy-remote.mjs.
contract LocalENS {
    address public immutable admin = msg.sender;
    mapping(bytes32 => address) public owner;
    function setOwner(bytes32 node, address account) external {
        require(msg.sender == admin, "admin only");
        owner[node] = account;
    }
}
contract LocalNameWrapper {
    address public immutable admin = msg.sender;
    mapping(uint256 => address) public ownerOf;
    function setOwner(uint256 id, address account) external {
        require(msg.sender == admin, "admin only");
        ownerOf[id] = account;
    }
}
