// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

contract IdentityAuth {
    mapping(address => bool) private registeredUsers;
    address public relayer;

    event UserRegistered(address indexed user);

    constructor(address _relayer) {
        relayer = _relayer;
    }

    function registerIdentity() external {
        require(!registeredUsers[msg.sender], "Usuario ya registrado");
        registeredUsers[msg.sender] = true;
        emit UserRegistered(msg.sender);
    }

    function registerFor(address user) external {
        require(msg.sender == relayer, "Solo el relayer");
        require(!registeredUsers[user], "Ya registrado");
        registeredUsers[user] = true;
        emit UserRegistered(user);
    }

    function setRelayer(address _relayer) external {
        require(msg.sender == relayer, "Solo el relayer actual");
        relayer = _relayer;
    }

    function isRegistered(address user) external view returns (bool) {
        return registeredUsers[user];
    }
}
