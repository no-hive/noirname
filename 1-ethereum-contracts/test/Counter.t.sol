// SPDX-License-Identifier: Apache-2.0
pragma solidity >=0.8.27;

import {Test} from "forge-std/Test.sol";
import {NamePortal} from "../src/NamePortal.sol";
import {LocalENS, LocalNameWrapper} from "../src/LocalENS.sol";

contract NamePortalTest is Test {
    NamePortal public namePortal;

    function setUp() public {
        LocalENS ens = new LocalENS();
        LocalNameWrapper wrapper = new LocalNameWrapper();
        namePortal = new NamePortal(address(ens), address(wrapper));
    }
}
