# App shell: PWA y fullscreen (follow-ups UI)

Instalabilidad, offline app-shell y pantalla completa del simulador, más la tokenización geométrica de componentes.

- **Issue:** [#22](https://github.com/atareao/corsim/issues/22) · **Change OpenSpec:** `openspec/changes/app-shell/` (archivado en `openspec/specs/app-shell/`).

## Qué es

- **PWA instalable**: `manifest.webmanifest` + icono SVG + `theme-color`, de modo que el simulador se pueda instalar en la tablet y arranque en `standalone`.
- **Offline app-shell**: service worker que cachea el shell (documento, manifest e icono) y los assets con hash, sirviendo el shell cuando no hay red.
- **Fullscreen real**: control (independiente del modo "Réplica") para entrar/salir de pantalla completa.
- **Tokenización**: dimensiones geométricas de componentes movidas a `tokens.ts`.

## Ficheros implicados

- `frontend/public/manifest.webmanifest` — nombre, `start_url`, `display: standalone`, colores, iconos.
- `frontend/public/icon.svg` — icono del manifest y favicon.
- `frontend/public/sw.js` — service worker (app-shell).
- `frontend/index.html` — `<link rel="manifest">`, `<meta name="theme-color">`, `icon`/`apple-touch-icon`.
- `frontend/src/pwa/registerServiceWorker.ts` — registro **solo en producción**.
- `frontend/src/hooks/useFullscreen.ts` + `frontend/src/components/FullscreenToggle/` — pantalla completa.
- `frontend/src/theme/tokens.ts` — tokens geométricos nuevos.
- Integración: `Chassis.tsx` y `InstructorPage.tsx` (toggle), `src/main.tsx` (registro SW).

## Cómo funciona

- **Manifest/theme-color**: `index.html` enlaza `/manifest.webmanifest`; el servidor (tower-http `ServeDir`) lo sirve como `application/manifest+json` (sin cambios de backend).
- **Service worker** (`sw.js`): cache `corsim-shell-v1`; precachea `/`, `/index.html`, `/manifest.webmanifest`, `/icon.svg`; **cache-first** para `/assets/*` y el shell; **network-first** para navegaciones con fallback al `index.html` cacheado; limpia caches antiguas en `activate`. Se registra desde `registerServiceWorker()` **solo si `import.meta.env.PROD`** y hay `navigator.serviceWorker` (no-op en dev/tests).
- **Fullscreen** (`useFullscreen`): `{ isFullscreen, supported, toggle }`; `toggle` llama `requestFullscreen()`/`exitFullscreen()` sobre `documentElement`; escucha `fullscreenchange`; si no hay soporte, `supported=false` y el control no se muestra o no hace nada.

## Variables / configuración

- Sin variables nuevas. La versión de caché del SW está en `sw.js` (`CACHE_NAME`); súbela al cambiar el shell si hace falta invalidarlo.

## Cómo habilitar / desplegar

- `pnpm build` copia `public/` a `dist/` (manifest, icono, `sw.js`). El servidor Rust sirve `dist/` tal cual (sin cambios).
- Instalación: abrir la app en el navegador → "Instalar" / "Añadir a pantalla de inicio".
- Pantalla completa: botón en la barra superior (monitor) y en la cabecera del panel de instructor.

## Decisiones

- **SW propio** (sin `vite-plugin-pwa`) para controlar la estrategia y evitar dependencias extra.
- Registro **solo en producción** para no interferir en dev/tests.
- Icono **SVG** (sizes `any`, `maskable`); los PNG de alta resolución y el `apple-touch-icon` PNG quedan como follow-up.

## Follow-ups

- `apple-touch-icon` en PNG (iOS no usa SVG bien) e iconos 192/512 dedicados.
- Offline completo (solo se cachea el app-shell; los datos vienen del backend por SSE).
- Traducción del manifest a otros idiomas (no aplica).