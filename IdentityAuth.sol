// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

contract IdentityAuth {

    // Mapeo de identidades registradas
    mapping(address => bool) private registeredUsers;

    // Evento para saber cuándo se registra alguien
    event UserRegistered(address user);

    // Registrar identidad
    function registerIdentity() external {
        require(!registeredUsers[msg.sender], "Usuario ya registrado");
        registeredUsers[msg.sender] = true;
        emit UserRegistered(msg.sender);
    }

    // Verificar si una identidad existe
    function isRegistered(address user) external view returns (bool) {
        return registeredUsers[user];
    }
}
