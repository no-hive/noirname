// SPDX-License-Identifier: Apache-2.0
pragma solidity >=0.8.27;

import {Script} from "forge-std/Script.sol";
import {NamePortal} from "../src/NamePortal.sol";

contract CounterScript is Script {
    address internal constant ENS_REGISTRY = 0x00000000000C2E074eC69A0dFb2997BA6C7d2e1e;
    address internal constant ENS_NAME_WRAPPER = 0xD4416b13d2b3a9aBae7AcD5D6C2BbDBE25686401;
    NamePortal public namePortal;

    function setUp() public {}

    function run() public {
        vm.startBroadcast();

        namePortal = new NamePortal(ENS_REGISTRY, ENS_NAME_WRAPPER);

        vm.stopBroadcast();
    }
}
