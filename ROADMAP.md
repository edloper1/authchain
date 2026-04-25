# AuthBlock — Roadmap de mejoras

> Estado actual: MVP funcional en Sepolia con autenticacion Web3, JWT y panel admin.

---

## Prioridad recomendada

1. **Rediseño UI Login** — primera impresion del producto
2. **Despliegue en Railway** — demo publica accesible
3. **Landing page** — pitch + link a demo en vivo

Despues: persistencia real · EIP-4361 · SDK npm · webhooks

---

## Frontend / UX

| Mejora | Descripcion |
|---|---|
| **Rediseño UI Login** | Branding, estados de carga, animaciones de firma |
| **Feedback visual claro** | Toasts, errores accionables, pasos numerados |
| **Mobile responsive** | MetaMask Mobile SDK, WalletConnect |
| **Demo interactiva** | Modo simulado sin wallet para onboarding |
| **Panel admin mejorado** | Graficas de intentos, metricas en tiempo real |
| **Pagina de registro** | Flujo para llamar `registerIdentity()` desde la UI |

### Notas tecnicas

- Agregar listeners de MetaMask para recargar al cambiar red o cuenta:
  ```javascript
  window.ethereum.on('chainChanged', () => window.location.reload());
  window.ethereum.on('accountsChanged', () => window.location.reload());
  ```
- Boton de logout (el endpoint `/logout` ya existe en el backend)
- Tailwind CSS via CDN o DaisyUI para mejorar el diseno sin build steps

---

## Backend / Seguridad

| Mejora | Descripcion |
|---|---|
| **Persistencia real** | SQLite o PostgreSQL para proyectos y usuarios (reemplaza `data/projects.json`) |
| **Webhook de eventos** | Notificar logins a sistemas externos del cliente |
| **Soporte multi-wallet** | EIP-4361 Sign-In with Ethereum (estandar SIWE) |
| **Refresh tokens** | Sesiones largas sin re-firma constante |
| **Logs de auditoria** | Exportar CSV/JSON, retencion configurable |
| **SDK para clientes** | npm package con hooks React |

### Notas tecnicas

- SQLite con `better-sqlite3`: una dependencia, sin servidor adicional
- EIP-4361 estandariza el mensaje de firma (compatibilidad con mas wallets y apps)
- El SDK podria exponerse como `public/sdk.js` antes de convertirlo en paquete npm:
  ```html
  <script src="https://tu-authblock.railway.app/sdk.js"></script>
  <script>
    AuthBlock.init({ projectId: "mi-app", onToken: (token) => { ... } });
  </script>
  ```
- Validar variables de entorno al arrancar para fallar rapido si falta `JWT_SECRET` o `CONTRACT_ADDRESS`

---

## Despliegue / Demo

| Mejora | Descripcion |
|---|---|
| **Railway / Render** | Backend gratuito con Redis incluido |
| **Vercel / Netlify** | Frontend estatico con dominio propio |
| **CI/CD con GitHub** | Actions: lint, test, deploy automatico en cada push |
| **Contrato en Sepolia** | Ya desplegado en `0x99166182aBEBE163c415149d0BBbab37d3676e5D` — documentar proceso de registro |
| **Monitoreo basico** | UptimeRobot + Sentry gratuitos |
| **Landing page** | Pitch del producto, link a demo en vivo |

### Pasos minimos para tener demo publica

1. Subir el repo a GitHub
2. Crear proyecto en [Railway](https://railway.app) conectando el repo
3. Configurar las variables de entorno en el panel de Railway (las mismas del `.env`)
4. El backend queda en una URL publica tipo `https://authblock-xxx.railway.app`
5. Apuntar la UI a esa URL (o desplegar el frontend en Vercel/Netlify)

---

## Estado por modulo

| Modulo | Estado |
|---|---|
| Challenge / firma / verificacion | Completo |
| JWT + logout + revocacion | Completo |
| Multi-tenant (projectId) | Completo |
| Refresh tokens | Completo |
| Persistencia SQLite | Completo |
| Migracion automatica desde JSON | Completo |
| Validacion de entorno al arrancar | Completo |
| Webhook de eventos por proyecto | Completo |
| Export de logs CSV/JSON | Completo |
| Mensaje estilo EIP-4361 | Completo (formato inspirado, sin libreria siwe) |
| Panel admin | Basico funcional |
| Redis | Opcional, integrado |
| Contrato IdentityAuth en Sepolia | Desplegado en `0x99166182aBEBE163c415149d0BBbab37d3676e5D` |
| Tests API | Cubiertos (DB en memoria en tests) |
| Frontend UI | MVP basico |
| Despliegue en produccion | Pendiente |
| SDK embebible | Pendiente |
| EIP-4361 estricto (libreria siwe) | Pendiente |
