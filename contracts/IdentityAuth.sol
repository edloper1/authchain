// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

contract IdentityAuth {
    mapping(address => bool) private registeredUsers;

    event UserRegistered(address indexed user);

    function registerIdentity() external {
        require(!registeredUsers[msg.sender], "Usuario ya registrado");
        registeredUsers[msg.sender] = true;
        emit UserRegistered(msg.sender);
    }

    function isRegistered(address user) external view returns (bool) {
        return registeredUsers[user];
    }
}
