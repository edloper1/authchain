# AuthBlock MVP

Autenticacion Web3 sin contrasenas estilo mini-Auth0. El usuario firma un mensaje con su wallet (MetaMask), el backend valida la firma y opcionalmente verifica el registro on-chain en el contrato `IdentityAuth`, luego emite un JWT.

## Stack

- **Backend:** Node.js 18+ / Express 5
- **Web3:** ethers 6 (verificacion de firma + llamada `isRegistered` al contrato)
- **Auth:** JWT con soporte de revocacion por logout
- **Persistencia:** memoria + `data/projects.json`; Redis opcional para nonces y revocacion
- **Frontend:** HTML + JS vanilla (demo de login y panel admin)
- **Contrato:** `IdentityAuth.sol` — desplegado externamente (Sepolia o red local)

## Contrato IdentityAuth

El contrato vive en `contracts/IdentityAuth.sol`. Solo tiene dos funciones:

```solidity
function registerIdentity() external;                          // registra msg.sender
function isRegistered(address user) external view returns (bool);
```

El contrato actualmente desplegado en Sepolia:
`0x99166182aBEBE163c415149d0BBbab37d3676e5D`

### Despliegue con Hardhat

Agrega `DEPLOYER_PRIVATE_KEY` a tu `.env` (la private key de la wallet que pagará el gas) y ejecuta:

```bash
# Compilar el contrato
npx hardhat compile

# Desplegar en red local (sin gastar ETH)
npx hardhat node                                               # terminal 1
npx hardhat run scripts/deploy.js --network localhost         # terminal 2

# Desplegar en Sepolia
npx hardhat run scripts/deploy.js --network sepolia
```

El script actualiza `CONTRACT_ADDRESS` en `.env` automáticamente y registra la wallet del deployer.

### Registrar wallets adicionales

```bash
# Registra la wallet del deployer (por defecto)
npx hardhat run scripts/register.js --network sepolia

# Registra otra wallet por su private key
REGISTER_PRIVATE_KEY=0xClave npx hardhat run scripts/register.js --network sepolia

# En local: registra todas las cuentas de prueba de Hardhat (tienen ETH)
ALL_ACCOUNTS=true npx hardhat run scripts/register.js --network localhost
```

> Nota: `registerIdentity()` usa `msg.sender`, por lo que registrar una wallet requiere su private key.
> Cada usuario puede registrarse a sí mismo llamando al contrato desde MetaMask.

### Verificar estado de registro

```bash
# Verifica la wallet del deployer
npx hardhat run scripts/check.js --network sepolia

# Verifica una dirección específica
CHECK_ADDRESS=0xTuDireccion npx hardhat run scripts/check.js --network sepolia

# Verifica todas las cuentas locales
ALL_ACCOUNTS=true npx hardhat run scripts/check.js --network localhost
```

## Configuracion

```bash
cp .env.example .env
```

Variables requeridas en `.env`:

| Variable | Descripcion | Ejemplo |
|---|---|---|
| `JWT_SECRET` | Secreto para firmar tokens | cadena larga aleatoria |
| `RPC_URL` | Nodo JSON-RPC (Infura, Alchemy, etc.) | `https://sepolia.infura.io/v3/TU_KEY` |
| `CONTRACT_ADDRESS` | Direccion del contrato `IdentityAuth` desplegado | `0x99166182...` |
| `CHAIN_ID` | ID de la red (Sepolia = 11155111) | `11155111` |
| `ADMIN_API_KEY` | Clave para acceder al panel admin | cadena aleatoria |
| `DEFAULT_PROJECT_ID` | Proyecto por defecto para rutas legacy | `demo-app` |

Variables opcionales:

| Variable | Descripcion |
|---|---|
| `REDIS_URL` | Activa persistencia en Redis para nonces y revocacion |
| `CHALLENGE_TTL_MS` | Tiempo de vida del challenge (default: 300000 ms = 5 min) |
| `TOKEN_TTL` | Tiempo de vida del JWT (default: `30m`) |
| `SKIP_ONCHAIN_CHECK` | Si `true`, omite la verificacion en el contrato (util para tests) |

## Ejecutar

```bash
npm install
node server.js
```

> `npm run dev` usa nodemon. Si falla por permisos ejecuta primero:
> `chmod +x node_modules/.bin/nodemon`

URLs disponibles:
- Demo login: `http://localhost:3000/?projectId=demo-app`
- Panel admin: `http://localhost:3000/admin`

## Flujo de autenticacion

```
Usuario                  Frontend              Backend               Contrato (Sepolia)
  |                         |                     |                        |
  |-- Conectar MetaMask ---> |                     |                        |
  |                         |-- POST /challenge -->|                        |
  |                         |<-- { nonce, msg } ---|                        |
  |<-- Firmar mensaje -------|                     |                        |
  |-- firma ----------------> |                     |                        |
  |                         |-- POST /verify ----->|                        |
  |                         |                     |-- isRegistered(addr) -->|
  |                         |                     |<-- true/false ----------|
  |                         |<-- { token: JWT } ---|                        |
  |                         |-- GET /me ---------->|                        |
  |                         |<-- { authenticated } |                        |
```

### Pasos para probar

1. Asegurate de que MetaMask esta en **Sepolia** (Chain ID 11155111) antes de conectar
2. Abre `http://localhost:3000/?projectId=demo-app`
3. Haz clic en **Conectar MetaMask** — verifica que Chain ID muestre `11155111`
4. Haz clic en **Firmar y autenticar** — MetaMask pide firmar un mensaje (sin gas)
5. Si tu wallet esta registrada en el contrato, recibes un JWT
6. Haz clic en **Consultar /me** para verificar la sesion activa

> Si tu wallet no esta registrada: ve a Remix IDE con Injected Provider en Sepolia,
> carga el contrato y llama `registerIdentity()` (requiere un poco de SepoliaETH para gas).

## Endpoints

### API por proyecto (recomendado)

```
POST /v1/projects/:projectId/auth/challenge   — solicita challenge
POST /v1/projects/:projectId/auth/verify      — verifica firma y emite JWT
POST /v1/projects/:projectId/auth/logout      — revoca el token actual
GET  /v1/projects/:projectId/me               — info de sesion (Bearer token)
```

### API Admin (requiere header `x-admin-key: TU_ADMIN_API_KEY`)

```
GET  /api/admin/projects                          — lista proyectos
POST /api/admin/projects                          — crea proyecto
POST /api/admin/projects/:projectId/rotate-secret — rota el secreto JWT
GET  /api/admin/projects/:projectId/attempts      — intentos de autenticacion
```

### Rutas legacy (compatibilidad con DEFAULT_PROJECT_ID)

```
POST /auth/challenge
POST /auth/verify
POST /auth/logout
GET  /me
GET  /health
```

## Pruebas

```bash
npm test
```

Las pruebas usan `SKIP_ONCHAIN_CHECK=true` para no depender de Sepolia.
Cubren: flujo completo, replay (`NONCE_USED`), expiracion (`CHALLENGE_EXPIRED`), flujo v1 multi-proyecto y API admin.

## Limitaciones actuales (MVP)

- Nonces y tokens revocados se guardan en **memoria** (se pierden al reiniciar el servidor). Configura `REDIS_URL` para persistencia.
- Proyectos guardados en `data/projects.json` (sin base de datos relacional).
- Rate limit basico por IP (25 peticiones por minuto en endpoints de auth).
- El contrato `IdentityAuth.sol` no esta versionado en este repositorio; se despliega por separado.
