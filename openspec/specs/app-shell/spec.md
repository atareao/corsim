# app-shell Specification

## Purpose
TBD - created by archiving change app-shell. Update Purpose after archive.

## Requirements

### Requirement: Installable app
El SPA SHALL exponer un `manifest.webmanifest` con nombre, `start_url` (`/`), `display: standalone`, colores de tema/fondo e iconos, enlazado desde `index.html` junto a `<meta name="theme-color">` y el icono, de modo que sea **instalable** desde el navegador.

#### Scenario: Manifest linked
- **WHEN** se carga `index.html`
- **THEN** incluye `<link rel="manifest">` y `<meta name="theme-color">`, y el manifest declara `display: standalone` con iconos válidos

### Requirement: Offline app shell
El SPA SHALL registrar (solo en producción) un **service worker** que cachee el app-shell (documento `index.html`, manifest e iconos) y los assets con hash, sirviendo el shell cuando la red no está disponible. En desarrollo y en tests no SHALL registrarse.

#### Scenario: Register only in production
- **WHEN** la app corre en modo desarrollo/test
- **THEN** no se registra ningún service worker

#### Scenario: App shell available offline
- **WHEN** el service worker está activo y la navegación falla por red
- **THEN** se sirve el `index.html` cacheado (app-shell)

### Requirement: Real fullscreen control
El SPA SHALL ofrecer un control (independiente del modo "Réplica") que entre y salga de **pantalla completa** mediante la Fullscreen API, accesible y disponible en `/` y `/instructor`, reflejando el estado (activo/inactivo).

#### Scenario: Enter and exit fullscreen
- **WHEN** se pulsa el control de fullscreen
- **THEN** se llama a `requestFullscreen()` (o `exitFullscreen()` si ya está activo) y el estado del control se actualiza

#### Scenario: Unsupported browser
- **WHEN** el navegador no soporta la Fullscreen API
- **THEN** el control no rompe la app (se puede ocultar/deshabilitar)
