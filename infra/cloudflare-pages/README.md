# Infraestructura — Cloudflare Pages (Capa Gratuita)

**Mili - Mi Libretica** se publica como un sitio estático puro en Cloudflare Pages (`USD 0/mes`, HTTPS automático, ancho de banda estático ilimitado).

## Parámetros de Build en Cloudflare Pages

| Campo | Valor |
|---|---|
| **Framework preset** | `Vite` (o `None`) |
| **Build command** | `npm run build` |
| **Build output directory** | `dist` |
| **Node.js version** (Variable de entorno) | `NODE_VERSION = 22` |
| **Variable opcional** | `VITE_DOLAR_API_URL = https://ve.dolarapi.com/v1/dolares/oficial` |

## Cabeceras HTTP y Caché

Cloudflare Pages aplica automáticamente `public/_headers` (copiado a `dist/_headers`):
- **Seguridad (`/*`):** `CSP` estricta sin `unsafe-eval`, `HSTS`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `X-Frame-Options: DENY`, `Permissions-Policy`.
- **Assets inmutables (`/assets/*`):** `max-age=31536000, immutable`.
- **Manifiesto, SW, HTML y salud (`/sw.js`, `/index.html`, `/health.json`):** `no-cache, must-revalidate`.
