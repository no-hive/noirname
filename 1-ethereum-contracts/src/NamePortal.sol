// SPDX-License-Identifier: Apache-2.0
pragma solidity 0.8.30;

// Minimal ABI-compatible Aztec 5.2.0 interfaces; verified against its real local Inbox.
interface IRegistry { function getCanonicalRollup() external view returns (address); }
interface IRollup {
    function getInbox() external view returns (IInbox);
    function getVersion() external view returns (uint256);
}
interface IInbox {
    struct L2Actor { bytes32 actor; uint256 version; }
    function sendL2Message(L2Actor calldata recipient, bytes32 content, bytes32 secretHash)
        external returns (bytes32, uint256);
}

interface IENSRegistry { function owner(bytes32 node) external view returns (address); }
interface INameWrapper { function ownerOf(uint256 id) external view returns (address); }

/// @notice Historical ENS ownership attestation. It does not track later transfers or expiry.
/// @dev The message secret is a bearer credential. Only its hash goes on Ethereum.
contract NamePortal {
    error NotNameOwner();
    error AlreadyInitialized();
    error NotDeployer();
    error NotInitialized();
    error InvalidAddress();
    error InvalidField();

    uint256 public constant FIELD_MODULUS =
        21888242871839275222246405745257275088548364400416034343698204186575808495617;
    IENSRegistry public immutable REGISTRY;
    INameWrapper public immutable WRAPPER;
    address public immutable deployer;
    bool public isInitialized;
    IRegistry public registry;
    bytes32 public l2Bridge;
    IRollup public rollup;
    IInbox public inbox;
    uint256 public rollupVersion;

    event Initialized(address indexed registry, address indexed rollup, address inbox,
        bytes32 l2Bridge, uint256 rollupVersion);
    event NameBridged(address indexed owner, bytes32 indexed nameHash, bytes32 indexed messageHash,
        uint256 messageIndex, bytes32 secretHash);

    /// @dev Explicit dependencies allow isolated local fixtures; mainnet deployment script pins ENS addresses.
    constructor(address ensRegistry, address nameWrapper) {
        if (ensRegistry.code.length == 0 || nameWrapper.code.length == 0) revert InvalidAddress();
        deployer = msg.sender;
        REGISTRY = IENSRegistry(ensRegistry);
        WRAPPER = INameWrapper(nameWrapper);
    }

    function initialize(address _registry, bytes32 _l2Bridge) external {
        if (msg.sender != deployer) revert NotDeployer();
        if (isInitialized) revert AlreadyInitialized();
        if (_registry.code.length == 0) revert InvalidAddress();
        if (uint256(_l2Bridge) == 0 || uint256(_l2Bridge) >= FIELD_MODULUS) revert InvalidField();
        isInitialized = true;
        registry = IRegistry(_registry);
        l2Bridge = _l2Bridge;
        rollup = IRollup(address(registry.getCanonicalRollup()));
        if (address(rollup).code.length == 0) revert InvalidAddress();
        inbox = rollup.getInbox();
        if (address(inbox).code.length == 0) revert InvalidAddress();
        rollupVersion = rollup.getVersion();
        emit Initialized(_registry, address(rollup), address(inbox), _l2Bridge, rollupVersion);
    }

    /// @notice Kept compatible with the original entry point; receipt event supplies recovery data.
    function enter_noirname(bytes32 nameHash, bytes32 secretHash) external returns (bool) {
        _bridge(nameHash, secretHash);
        return true;
    }

    function bridge(bytes32 nameHash, bytes32 secretHash) external returns (bytes32 messageHash, uint256 messageIndex) {
        return _bridge(nameHash, secretHash);
    }

    function ownerOf(bytes32 node) public view returns (address owner) {
        owner = REGISTRY.owner(node);
        if (owner == address(WRAPPER)) owner = WRAPPER.ownerOf(uint256(node));
    }

    function contentHash(bytes32 nameHash) public pure returns (bytes32) {
        return bytes32(uint256(sha256(abi.encodeWithSignature("mint_to_private(bytes32)", nameHash))) >> 8);
    }

    function _bridge(bytes32 nameHash, bytes32 secretHash) internal returns (bytes32 messageHash, uint256 messageIndex) {
        if (!isInitialized) revert NotInitialized();
        if (uint256(secretHash) == 0 || uint256(secretHash) >= FIELD_MODULUS) revert InvalidField();
        if (msg.sender != ownerOf(nameHash)) revert NotNameOwner();
        (messageHash, messageIndex) = inbox.sendL2Message(
            IInbox.L2Actor(l2Bridge, rollupVersion), contentHash(nameHash), secretHash);
        emit NameBridged(msg.sender, nameHash, messageHash, messageIndex, secretHash);
    }
}
