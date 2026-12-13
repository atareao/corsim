# Tasks — app-shell

## 1. PWA: manifest, iconos y theme-color
- [x] 1.1 `frontend/public/manifest.webmanifest` (nombre, start_url `/`, display standalone, theme/background, iconos) + icono SVG.
- [x] 1.2 `index.html`: `<link rel="manifest">`, `<meta name="theme-color">`, `<link rel="icon">`.

## 2. Service worker (app-shell offline)
- [x] 2.1 RED: test del registro condicional (no se registra en test/dev).
- [x] 2.2 GREEN: `frontend/public/sw.js` (cache app-shell + assets) + registro solo en producción.

## 3. Fullscreen real
- [x] 3.1 RED: `useFullscreen` (enter/exit, estado, soporte) con documento inyectable; test.
- [x] 3.2 GREEN: hook + `FullscreenToggle` accesible; integrarlo en `/` y `/instructor`; test.

## 4. Tokenización geométrica
- [x] 4.1 Tokens en `tokens.ts` para los 6 literales (`InstructorPage`, `Chassis`×2, `PacerPanel`×2, `DeaPanel`, `StatusBar`).
- [x] 4.2 Sustituir literales por tokens; test/grep de que no quedan absolutos.

## 5. Cierre
- [x] 5.1 Puertas frontend (test/typecheck/lint) verdes; verificación visual (manifest/fullscreen).
- [x] 5.2 `docs/app-shell.md`; archivar el change.
