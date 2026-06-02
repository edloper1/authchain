# AuthBlock

Autenticación Web3 sin contraseña basada en firma de wallets Ethereum y JWT. El usuario conecta su wallet (MetaMask), firma un mensaje de desafío, y recibe un JWT que puede usarse como sesión en cualquier proyecto registrado.

## Arquitectura

```
┌─────────────────────────────────────────────────────────────────┐
│  Frontend  (React + Vite · puerto 5173)                         │
│  Login · Demo · Registro · Admin Dashboard                      │
└───────────────────────┬─────────────────────────────────────────┘
                        │ HTTP (proxy Vite en dev)
┌───────────────────────▼─────────────────────────────────────────┐
│  Backend  (Express · puerto 3000)                               │
│                                                                 │
│  server.js ──► app.js ──► src/routes/auth.routes.js             │
│                       └──► src/routes/admin.routes.js           │
│                                                                 │
│  src/services/auth.service.js  (challenge · verify · JWT)       │
│  src/middleware/  (requireAdmin · requireProject · requireAuth) │
│  db.js  (SQLite via better-sqlite3)                             │
└───────────────────────┬─────────────────────────────────────────┘
                        │ ethers.js (opcional)
┌───────────────────────▼─────────────────────────────────────────┐
│  Contrato Solidity  IdentityAuth.sol                            │
│  Hardhat local  ·  Sepolia testnet                              │
└─────────────────────────────────────────────────────────────────┘
```

### Flujo de autenticación

```
Cliente                    Backend                      Contrato
  │                           │                            │
  ├─ POST /auth/challenge ────►│                            │
  │   {address, chainId}      │ genera nonce + mensaje     │
  │◄──────────────────────────┤ almacena challenge         │
  │   {nonce, message}        │                            │
  │                           │                            │
  ├─ firma el mensaje ────────┤                            │
  │  (MetaMask)               │                            │
  │                           │                            │
  ├─ POST /auth/verify ───────►│                            │
  │   {address, chainId,      │ verifica firma             │
  │    nonce, signature}      ├─ isRegistered(address) ───►│
  │                           │◄───────────────────────────┤
  │◄──────────────────────────┤ emite JWT + refreshToken   │
  │   {token, refreshToken}   │                            │
```

## Estructura del proyecto

```
authchain/
├── server.js              # Punto de entrada: dotenv, validateEnv, startServer
├── app.js                 # Express: middleware global, montaje de rutas
├── db.js                  # Capa de datos: SQLite (better-sqlite3)
├── src/
│   ├── config.js          # Variables de entorno parseadas + provider ethers
│   ├── middleware/
│   │   ├── requireAdmin.js         # Valida x-admin-key
│   │   ├── requireProject.js       # Carga req.project desde DB
│   │   └── projectRequireAuth.js   # Valida JWT Bearer
│   ├── routes/
│   │   ├── auth.routes.js   # /v1/projects/:id/auth/* y rutas legacy
│   │   └── admin.routes.js  # /api/admin/*
│   └── services/
│       └── auth.service.js  # Challenge, verify, JWT, Redis, revocación
├── contracts/
│   └── IdentityAuth.sol   # Contrato de registro on-chain
├── scripts/
│   ├── deploy.js          # Despliega IdentityAuth
│   ├── register.js        # Registra una wallet en el contrato
│   └── check.js           # Comprueba si una wallet está registrada
├── test/
│   └── auth.test.js       # Tests de integración (Node test runner)
├── legacy/                # SPA HTML/JS servida estáticamente por Express
├── frontend/              # React + Vite (UI principal)
│   ├── src/app/App.tsx
│   └── ...
├── data/
│   └── authblock.db       # Base de datos SQLite (se crea automáticamente)
├── .env.example           # Plantilla de variables de entorno del backend
└── frontend/.env.example  # Plantilla de variables de entorno del frontend
```

## Requisitos previos

- **Node.js** 20 o superior
- **npm** (incluido con Node)
- **pnpm** — solo para el frontend: `npm install -g pnpm`
- **MetaMask** — extensión de navegador (para usar el flujo de autenticación)
- **Hardhat** — opcional, solo para el modo con cadena local

## Setup local

### Modo 1 — Sin cadena (más rápido, recomendado para desarrollo)

No requiere wallet ni contrato. Ideal para probar la API y el frontend.

```bash
# 1. Clonar el repositorio
git clone <repo-url> authchain
cd authchain

# 2. Instalar dependencias del backend
npm install

# 3. Configurar variables de entorno
cp .env.example .env
# Editar .env: establecer JWT_SECRET y ADMIN_API_KEY, y activar:
#   SKIP_ONCHAIN_CHECK=true
#   CHAIN_ID=31337

# 4. Arrancar el backend
npm run dev
# → http://localhost:3000

# 5. (Opcional) Arrancar el frontend en otra terminal
cd frontend
pnpm install
pnpm dev
# → http://localhost:5173
```

### Modo 2 — Hardhat local (con contrato desplegado localmente)

Requiere MetaMask configurada con la red Hardhat (Chain ID 31337, RPC `http://127.0.0.1:8545`).

```bash
# Terminal 1: nodo Hardhat
npx hardhat node

# Terminal 2: compilar y desplegar el contrato
npm run compile
npm run deploy:local
# Copia la dirección del contrato que imprime el script

# Editar .env:
#   RPC_URL=http://127.0.0.1:8545
#   CONTRACT_ADDRESS=<dirección copiada>
#   CHAIN_ID=31337
#   SKIP_ONCHAIN_CHECK=false

# Registrar tu wallet en el contrato (usa una cuenta de Hardhat)
npm run register:local

# Terminal 3: backend
npm run dev

# Terminal 4: frontend (opcional)
cd frontend && pnpm dev
```

### Modo 3 — Sepolia testnet

Requiere una cuenta con ETH de testnet en Sepolia y un proveedor RPC (Infura, Alchemy, etc.).

```bash
# Editar .env:
#   RPC_URL=https://sepolia.infura.io/v3/<tu-key>
#   CONTRACT_ADDRESS=<dirección desplegada en Sepolia>
#   DEPLOYER_PRIVATE_KEY=0x<clave-privada>
#   CHAIN_ID=11155111
#   SKIP_ONCHAIN_CHECK=false

# Desplegar contrato
npm run deploy:sepolia

# Registrar wallet
npm run register:sepolia

# Arrancar backend
npm start
```

## Variables de entorno

### Backend (`.env`)

| Variable | Valor por defecto | Descripción |
|---|---|---|
| `PORT` | `3000` | Puerto del servidor Express |
| `JWT_SECRET` | — | **Obligatorio.** Secreto para firmar JWT |
| `ADMIN_API_KEY` | — | **Obligatorio.** Clave para el panel admin |
| `CHAIN_ID` | `11155111` | Chain ID esperada (Sepolia = 11155111, Hardhat = 31337) |
| `RPC_URL` | — | URL del proveedor RPC (no requerida si `SKIP_ONCHAIN_CHECK=true`) |
| `CONTRACT_ADDRESS` | — | Dirección del contrato `IdentityAuth` desplegado |
| `DEPLOYER_PRIVATE_KEY` | — | Clave privada para scripts de deploy/register |
| `SKIP_ONCHAIN_CHECK` | `false` | `true` para omitir la verificación on-chain |
| `FRONTEND_ORIGIN` | `*` | Origen CORS permitido (ej: `http://localhost:5173`) |
| `CHALLENGE_TTL_MS` | `300000` | Tiempo de vida del challenge en ms (5 min) |
| `TOKEN_TTL` | `30m` | Expiración del JWT de acceso |
| `REFRESH_TOKEN_TTL_SECONDS` | `604800` | Expiración del refresh token (7 días) |
| `REDIS_URL` | — | URL de Redis (opcional; usa memoria si no se configura) |
| `DEFAULT_PROJECT_ID` | `demo-app` | ID del proyecto por defecto para las rutas legacy |
| `DB_PATH` | `data/authblock.db` | Ruta al archivo SQLite |

### Frontend (`frontend/.env`)

| Variable | Valor por defecto | Descripción |
|---|---|---|
| `VITE_DEFAULT_PROJECT_ID` | `demo-app` | Project ID usado si no hay `?projectId=` en la URL |

## Scripts disponibles

### Backend

```bash
npm run dev          # Servidor con recarga automática (nodemon)
npm start            # Servidor en producción
npm test             # Tests de integración (Node built-in test runner)
npm run compile      # Compila el contrato Solidity con Hardhat
npm run deploy:local   # Despliega IdentityAuth en Hardhat local
npm run deploy:sepolia # Despliega IdentityAuth en Sepolia
npm run register:local   # Registra una wallet en Hardhat local
npm run register:sepolia # Registra una wallet en Sepolia
npm run check:local    # Verifica registro de wallet en Hardhat local
npm run check:sepolia  # Verifica registro de wallet en Sepolia
```

### Frontend

```bash
pnpm dev     # Servidor de desarrollo Vite (puerto 5173)
pnpm build   # Compilación de producción
pnpm preview # Previsualización del build
```

## Referencia de la API

### Autenticación (por proyecto)

| Método | Ruta | Descripción |
|---|---|---|
| `POST` | `/v1/projects/:projectId/auth/challenge` | Genera un challenge para la dirección indicada |
| `POST` | `/v1/projects/:projectId/auth/verify` | Verifica la firma y emite JWT + refreshToken |
| `POST` | `/v1/projects/:projectId/auth/refresh` | Renueva el JWT con un refreshToken válido |
| `GET`  | `/v1/projects/:projectId/me` | Devuelve los datos del usuario autenticado |
| `POST` | `/v1/projects/:projectId/auth/logout` | Revoca el JWT y el refreshToken |

### Rutas legacy (proyecto por defecto)

| Método | Ruta | Descripción |
|---|---|---|
| `POST` | `/auth/challenge` | Challenge para `DEFAULT_PROJECT_ID` |
| `POST` | `/auth/verify` | Verify para `DEFAULT_PROJECT_ID` |
| `GET`  | `/me` | Datos del usuario autenticado |
| `POST` | `/auth/logout` | Cierra sesión |

### Admin (requiere `x-admin-key` header)

| Método | Ruta | Descripción |
|---|---|---|
| `GET`  | `/api/admin/projects` | Lista todos los proyectos |
| `POST` | `/api/admin/projects` | Crea un nuevo proyecto |
| `POST` | `/api/admin/projects/:projectId/rotate-secret` | Rota el JWT secret del proyecto |
| `GET`  | `/api/admin/projects/:projectId/attempts` | Lista intentos de autenticación (`?format=csv` para exportar) |

### Health

| Método | Ruta | Descripción |
|---|---|---|
| `GET` | `/health` | Estado del servidor, contrato y Redis |

## Persistencia

Los datos se almacenan en SQLite (`data/authblock.db`) con tres tablas:

- `projects` — proyectos registrados con sus configuraciones
- `auth_attempts` — registro de todos los intentos de autenticación
- `refresh_tokens` — tokens de refresco activos

Al iniciar, si existe un `data/projects.json` legado, se migra automáticamente a SQLite.

## Redis (opcional)

Si se configura `REDIS_URL`, los challenges y los tokens revocados se almacenan en Redis en lugar de memoria. Esto permite ejecutar múltiples instancias del backend sin perder estado.

Sin Redis, el estado se mantiene en memoria y se pierde al reiniciar el servidor.

## Despliegue en producción

El backend Express puede servir tanto la API como el frontend compilado desde un único proceso. El flujo es:

```
pnpm build  (en frontend/)  →  frontend/dist/
node server.js              →  sirve API + frontend/dist/ en el mismo puerto
```

### Opción A — Railway (recomendado, más sencillo)

[Railway](https://railway.app) soporta Node.js y permite montar un volumen persistente para SQLite.

```bash
# 1. Crear cuenta en railway.app e instalar la CLI
npm install -g @railway/cli
railway login

# 2. Desde la raíz del proyecto
railway init
railway up
```

En el panel de Railway, configura:

| Variable | Valor |
|---|---|
| `JWT_SECRET` | cadena aleatoria larga |
| `ADMIN_API_KEY` | cadena aleatoria larga |
| `PORT` | `3000` (Railway lo inyecta automáticamente como `$PORT`) |
| `SKIP_ONCHAIN_CHECK` | `true` (o `false` si tienes contrato en Sepolia) |
| `RPC_URL` | URL de Infura/Alchemy (solo si `SKIP_ONCHAIN_CHECK=false`) |
| `CONTRACT_ADDRESS` | dirección del contrato desplegado |
| `CHAIN_ID` | `11155111` |
| `FRONTEND_ORIGIN` | dominio de tu frontend (ej: `https://mi-app.vercel.app`) |
| `DB_PATH` | `/data/authblock.db` |

Añade un **volumen persistente** montado en `/data` para que la base de datos SQLite no se pierda entre reinicios.

El `Procfile` (o el campo `startCommand` en Railway) debe ser:

```
npm run build && npm start
```

### Opción B — Render

En [Render](https://render.com) crea un **Web Service** con:

- **Build Command:** `npm install && npm run build`
- **Start Command:** `npm start`
- **Environment:** Node 20
- Variables de entorno: igual que Railway
- **Disk:** añade un disco persistente montado en `/data` y pon `DB_PATH=/data/authblock.db`

### Opción C — Frontend en Vercel + Backend en Railway/Render

Si prefieres desplegar el frontend por separado para aprovechar el CDN de Vercel:

**Backend (Railway/Render):** igual que antes, pero sin el build del frontend.

**Frontend (Vercel):**

```bash
# En el directorio frontend/
vercel deploy
```

Variables de entorno en Vercel:

```
VITE_DEFAULT_PROJECT_ID=demo-app
```

> Al deployar el frontend en un dominio separado, el backend recibe peticiones cross-origin. Asegúrate de configurar `FRONTEND_ORIGIN=https://tu-frontend.vercel.app` en el backend.

### Opción D — VPS propio (Ubuntu + PM2 + Nginx)

```bash
# En el servidor
git clone <repo> authchain && cd authchain
npm install
npm run build          # compila el frontend
cp .env.example .env   # editar con los valores de producción

# Instalar PM2 si no está
npm install -g pm2

# Arrancar con PM2
pm2 start server.js --name authblock
pm2 save && pm2 startup

# Nginx como proxy inverso (archivo /etc/nginx/sites-available/authblock)
# server {
#   listen 80;
#   server_name tu-dominio.com;
#   location / { proxy_pass http://localhost:3000; }
# }
```

---

## Integrar AuthBlock en otro sitio web

AuthBlock actúa como un **proveedor de autenticación externo**. Tu sitio existente delega el login a AuthBlock y recibe un JWT firmado que puede usar para proteger sus propias rutas.

### 1. Crear un proyecto para tu sitio

```bash
curl -X POST https://tu-authblock.railway.app/api/admin/projects \
  -H "Content-Type: application/json" \
  -H "x-admin-key: TU_ADMIN_API_KEY" \
  -d '{
    "name": "Mi Sitio Web",
    "projectId": "mi-sitio",
    "allowedOrigins": ["https://mi-sitio.com"],
    "allowedChainIds": [11155111]
  }'
# Respuesta: { "project": { "id": "mi-sitio", ... } }
```

### 2. Implementar el flujo en el frontend de tu sitio

```javascript
const AUTHBLOCK_URL = "https://tu-authblock.railway.app";
const PROJECT_ID    = "mi-sitio";

async function loginConWallet(provider) {
  const signer  = await provider.getSigner();
  const address = await signer.getAddress();
  const network = await provider.getNetwork();
  const chainId = Number(network.chainId);

  // Paso 1 — Pedir challenge
  const { nonce, message } = await fetch(
    `${AUTHBLOCK_URL}/v1/projects/${PROJECT_ID}/auth/challenge`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ address, chainId }),
    }
  ).then(r => r.json());

  // Paso 2 — Firmar el mensaje con MetaMask
  const signature = await signer.signMessage(message);

  // Paso 3 — Verificar firma y obtener JWT
  const { token, refreshToken } = await fetch(
    `${AUTHBLOCK_URL}/v1/projects/${PROJECT_ID}/auth/verify`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ address, chainId, nonce, signature }),
    }
  ).then(r => r.json());

  // Guardar el token en localStorage o sessionStorage
  localStorage.setItem("authblock_token", token);
  return { token, refreshToken };
}
```

### 3. Validar el JWT en el backend de tu sitio

Tienes dos opciones para proteger tus rutas:

**Opción A — Verificación remota (sin compartir secretos)**

```javascript
// En tu backend Express/Next.js/etc.
async function verificarToken(token) {
  const res = await fetch(
    `${AUTHBLOCK_URL}/v1/projects/${PROJECT_ID}/me`,
    { headers: { Authorization: `Bearer ${token}` } }
  );
  if (!res.ok) throw new Error("Token inválido");
  return res.json(); // { authenticated: true, address: "0x...", projectId: "mi-sitio" }
}
```

**Opción B — Verificación local con JWT (más rápido, cero latencia extra)**

```javascript
const jwt = require("jsonwebtoken");
// JWT_SECRET debe coincidir con el valor configurado en AuthBlock
const JWT_SECRET = process.env.AUTHBLOCK_JWT_SECRET;

function verificarToken(token) {
  return jwt.verify(token, JWT_SECRET);
  // Devuelve: { address: "0x...", projectId: "mi-sitio", iat, exp, jti }
}
```

> Para la opción B, el `JWT_SECRET` de AuthBlock debe mantenerse en secreto y compartirse solo con los backends de confianza que necesiten verificar tokens directamente.

### 4. Ejemplo de ruta protegida

```javascript
// Middleware para rutas protegidas en tu backend
app.get("/api/perfil", async (req, res) => {
  const token = req.headers.authorization?.slice("Bearer ".length);
  if (!token) return res.status(401).json({ error: "No autenticado" });

  try {
    const { address, projectId } = await verificarToken(token);
    const usuario = await db.findUser({ address, projectId });
    res.json({ perfil: usuario });
  } catch {
    res.status(401).json({ error: "Token inválido o expirado" });
  }
});
```

### Resumen del flujo completo

```
Tu sitio (frontend)          AuthBlock API          Tu sitio (backend)
        │                         │                         │
        ├─ challenge ────────────►│                         │
        │◄────────────────────────┤ {nonce, message}        │
        ├─ signMessage (MetaMask) │                         │
        ├─ verify ───────────────►│                         │
        │◄────────────────────────┤ {token, refreshToken}   │
        │                         │                         │
        ├─ GET /api/perfil ───────────────────────────────►│
        │   Authorization: Bearer <token>                  │
        │                         │◄─ verify token ────────┤
        │                         │──────────────────────►│
        │◄──────────────────────────────── {perfil} ───────┤
```

## Tests

```bash
npm test
```

Ejecuta 6 pruebas de integración con base de datos en memoria (`:memory:`) y `SKIP_ONCHAIN_CHECK=true`. Cubren: flujo completo de auth, rechazo de chain ID inválida, reuso de nonce, expiración de challenge, flujo v1, y creación de proyectos vía admin.
