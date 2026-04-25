# AuthBlock - Documento Tecnico Ejecutable (MVP)

## 1. Resumen Ejecutivo
AuthBlock es un MVP de autenticacion descentralizada (Web3) sin contrasenas, usando wallets como identidad del usuario.

Objetivo principal: demostrar un flujo completo y funcional de autenticacion por firma criptografica, con blockchain como fuente de verdad para identidades registradas.

## 2. Problema, Propuesta de Valor y Alcance
### Problema
- Riesgo de robo de credenciales en autenticacion tradicional.
- Alta exposicion a phishing por uso de contrasenas.
- Dependencia de bases de datos centralizadas de credenciales.

### Propuesta de valor
- Login sin contrasena mediante wallet y firma.
- Menor superficie de ataque sobre credenciales.
- Identidad verificable contra smart contract inmutable.

### Alcance MVP (incluye)
- Registro de wallet en blockchain.
- Login por challenge-response.
- Backend que verifica firma y estado de registro.
- Emision de sesion (JWT) para acceso a endpoints protegidos.
- UI basica para conectar wallet y autenticarse.

### Fuera de alcance MVP (no incluye)
- Recuperacion de cuenta sin wallet.
- KYC/GDPR/compliance legal.
- Hardening de nivel enterprise (WAF, SIEM avanzado, HSM).
- Alta disponibilidad y escalado multi-region.

## 3. Estado Actual
Completado:
- Smart contract `IdentityAuth` en Solidity.
- Funciones implementadas: `registerIdentity()`, `isRegistered(address)`.
- Pruebas locales exitosas en entorno simulado (Remix VM).

Pendiente:
- Flujo completo frontend + backend + smart contract.
- Seguridad minima del challenge.
- Despliegue y pruebas de integracion en Sepolia.

## 4. Arquitectura Objetivo del MVP
```text
Frontend Web
  -> Wallet (MetaMask)
  -> Firma de challenge
  -> Backend API (verificacion + sesion)
  -> Smart Contract IdentityAuth (fuente de verdad)
```

Principio clave:
- El smart contract NO autentica por si mismo.
- El backend valida firma y controla sesion.
- El contrato solo responde: "wallet registrada o no".

## 5. Flujo de Autenticacion (Especificacion)
1. Usuario abre la app y conecta MetaMask.
2. Frontend solicita challenge al backend (`/auth/challenge`).
3. Backend crea nonce unico, lo guarda temporalmente y devuelve mensaje firmado.
4. Usuario firma el challenge con su wallet.
5. Frontend envia firma + address + nonce a backend (`/auth/verify`).
6. Backend:
   - verifica integridad y expiracion del challenge,
   - recupera address desde firma,
   - compara address recuperada vs address declarada,
   - consulta `isRegistered(address)` en contrato.
7. Si todo es valido, backend emite JWT de sesion.
8. Frontend usa JWT para consumir endpoints protegidos.

## 6. Requisitos de Seguridad Minimos del MVP
### Challenge/Nonce
- Nonce criptograficamente aleatorio.
- Un solo uso (invalidar inmediatamente despues de verificar).
- Expiracion corta (recomendado: 5 minutos).
- Asociado a `address`, `chainId`, `domain` y timestamp.

### Prevencion de replay
- Rechazar nonce usado o expirado.
- Rechazar firma de otro `chainId`.
- Rechazar challenge emitido para otro dominio.

### Backend
- Rate limit en endpoints `/auth/challenge` y `/auth/verify`.
- Validacion estricta de inputs.
- CORS restringido al frontend autorizado.
- Logs de auditoria basicos (sin guardar datos sensibles).

### Sesion
- JWT firmado por backend (expiracion corta, ej. 15-60 min).
- Revocacion simple para MVP: blacklist en memoria o rotacion de secret.

## 7. Contratos e Interfaces del Sistema
### Smart Contract (Solidity)
- `registerIdentity(address user)` o equivalente.
- `isRegistered(address user) returns (bool)`.

### API Backend (propuesta)
- `POST /auth/challenge`
  - input: `{ address, chainId }`
  - output: `{ nonce, message, expiresAt }`
- `POST /auth/verify`
  - input: `{ address, chainId, nonce, signature }`
  - output ok: `{ token, user: { address } }`
  - output error: `{ code, message }`
- `GET /me` (protegido)
  - output: `{ address, authenticated: true }`

## 8. Criterios de Aceptacion (Definition of Done)
### Hito 1 - Conexion Web3
- Usuario conecta MetaMask desde frontend.
- Frontend detecta `address` y `chainId`.

### Hito 2 - Firma y verificacion
- Se genera challenge unico por solicitud.
- Firma valida autentica al usuario.
- Firma invalida retorna error controlado.

### Hito 3 - Verificacion on-chain
- Wallet no registrada: acceso denegado.
- Wallet registrada: autenticacion permitida.

### Hito 4 - Sesion y endpoint protegido
- Backend emite JWT tras verificacion exitosa.
- Endpoint protegido responde solo con token valido.

### Hito 5 - Integracion testnet
- Contrato desplegado en Sepolia.
- Flujo completo funciona contra Sepolia end-to-end.

## 9. Plan de Implementacion por Fases (Sprints Cortos)
### Fase 1 - Base tecnica
- Crear estructura: `frontend/`, `backend/`, `contracts/`.
- Configurar variables de entorno (`RPC_URL`, `CONTRACT_ADDRESS`, `JWT_SECRET`).
- Integrar libreria Web3 (ethers.js recomendada).

### Fase 2 - Backend de autenticacion
- Implementar `POST /auth/challenge`.
- Implementar `POST /auth/verify`.
- Implementar almacenamiento temporal de nonce (memoria para MVP).
- Agregar middleware JWT y endpoint `/me`.

### Fase 3 - Frontend de login Web3
- Boton conectar MetaMask.
- Solicitud y firma de challenge.
- Manejo de token y estado autenticado.
- Vista de errores claros (firma rechazada, no registrado, expirado).

### Fase 4 - Integracion blockchain
- Conectar backend con contrato `IdentityAuth`.
- Resolver lectura `isRegistered(address)` en red local y Sepolia.
- Probar casos positivo/negativo.

### Fase 5 - Pruebas y estabilizacion
- Pruebas unitarias minimas backend (challenge, verify, JWT).
- Pruebas de integracion del flujo completo.
- Checklist de seguridad MVP.

## 10. Matriz de Riesgos y Mitigaciones
- Replay attack por nonce reutilizado -> invalidar nonce tras uso y TTL corto.
- Firma en red incorrecta -> validar `chainId` esperado.
- Abuso de endpoints -> rate limiting + throttling.
- Contrato mal configurado -> validacion de `CONTRACT_ADDRESS` al iniciar.
- UX confusa al fallar firma -> mensajes de error accionables en frontend.

## 11. Metricas Minimas del MVP
- Tasa de login exitoso >= 90% en pruebas controladas.
- Tiempo promedio de autenticacion < 3 segundos (sin contar confirmacion manual del wallet).
- 0 nonces aceptados despues de uso o expiracion.
- 100% de endpoints protegidos rechazan token invalido/ausente.

## 12. Checklist de Entrega
- [ ] Smart contract desplegado (local + Sepolia).
- [ ] Endpoints `/auth/challenge` y `/auth/verify` operativos.
- [ ] Verificacion de firma y registro on-chain funcionando.
- [ ] Emision y validacion de JWT implementada.
- [ ] Frontend completo de login Web3 funcionando.
- [ ] Pruebas de integracion ejecutadas y documentadas.
- [ ] README con instrucciones de ejecucion local.

## 13. Modelo de Negocio (Hipotesis Inicial)
- API de autenticacion como servicio (SaaS).
- Plan freemium para desarrolladores.
- Cobro por volumen de autenticaciones.
- Integraciones B2B para plataformas Web2/Web3.

## 14. Guia para IA/Desarrollo Asistido
Al generar codigo para este proyecto, respetar:
- Separacion estricta entre frontend, backend y blockchain.
- Flujo challenge-response con nonce de un solo uso.
- Verificacion criptografica en backend (no en contrato).
- Contrato como fuente de verdad de registro, no de sesion.
- Buenas practicas de seguridad minimas para MVP.