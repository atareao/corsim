# Tasks — accessories (P4)

## 1. Palas externas interactivas (apex/esternón)
- [ ] 1.1 RED: test de `ExternalPaddles` — con **una sola** pala pulsada **no** se emite shock; con **las dos** pulsadas se emite `shock { source:'Palas', frontButton:false, leftPaddle:true, rightPaddle:true }` **una sola vez**.
- [ ] 1.2 GREEN: componente `frontend/src/components/ExternalPaddles/ExternalPaddles.tsx` — dos palas (izq=apex, der=esternón) con asa y botón naranja, fieles a `docs/referencia/02-palas-manuales.png`; conjunto de botones pulsados (`pointerdown/up/cancel/leave`); emite al completar ambos y armado; indicación «Pulse ambos botones para descargar»; `aria-label` por pala.
- [ ] 1.3 GREEN: `MonitorPage` — `handlePaddleShock` (envía el `shock` con `leftPaddle/rightPaddle`); pasa el handler a `ExternalPaddles`; renderiza el dock **solo cuando `accessory === 'Palas'`**.
- [ ] 1.4 Tests de integración: con `accessory='Palas'` el botón frontal `Shock` está **deshabilitado** y el `ExternalPaddles` visible; con `Elect`/`Parche` no hay dock y el frontal funciona.
- [ ] 1.5 Tokens: añadir colores/geometría de las palas a `frontend/src/theme/tokens.ts` (sin literales en JSX) + test de tokens si aplica.

## 2. Colocación de parches (componente reutilizable)
- [ ] 2.1 RED: test que verifica que la guía de parches aparece con `accessory='Parche'` y que `DeaPanel` sigue renderizando el mismo diagrama (`data-testid="dea-pad-graphic"`).
- [ ] 2.2 GREEN: extraer `PadPlacementGraphic` de `DeaPanel.tsx` a `frontend/src/components/PadPlacementGraphic/PadPlacementGraphic.tsx` (conservando `data-testid`/`aria-label`); `DeaPanel` lo importa.
- [ ] 2.3 GREEN: mostrar la guía de parches (mismo componente) cuando `accessory === 'Parche'`, con posición en el torso coherente con `docs/referencia/07-parches-europads.png`.
- [ ] 2.4 Test de unicidad: ambos contextos (DEA y guía con `Parche`) usan el mismo componente (sin copia divergente).

## 3. Verificación visual
- [ ] 3.1 Ampliar/ejecutar `just shots` para capturar el estado con `accessory='Palas'` (dock de palas) y con `accessory='Parche'` (guía de parches).
- [ ] 3.2 Comparar los PNG contra `docs/referencia/02-palas-manuales.png` y `07-parches-europads.png`; ajustar hasta coincidir.

## 4. Cierre
- [ ] 4.1 Puertas: `pnpm typecheck` · `pnpm lint` (0 warnings) · `pnpm test` · `pnpm build`; raíz `just check`.
- [ ] 4.2 Auditoría `@react-reviewer` (a11y de palas, tokens, sin literales) y correcciones.
- [ ] 4.3 `docs/accessories.md`; marcar tareas; `openspec archive accessories`; PR a `development` (cierra #29).
