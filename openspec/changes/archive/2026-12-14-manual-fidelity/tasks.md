# Tasks — manual-fidelity

## 0. Material de referencia (docs)
- [x] 0.1 Excluir del repo el material con copyright (`docs/manual.pdf`, `docs/imagenes-menu.pdf` y fotos de menú) vía `.gitignore`; se conserva solo en local.
- [x] 0.2 Transcribir a `docs/manual-fidelity.md` los valores y etiquetas oficiales usados (sin incluir imágenes del manual).
- [x] 0.3 Verificar: `git status` no lista los PDFs.

## 1. Escalera de energía (Caso 1)
- [x] 1.1 RED: test (backend `sim-core` + frontend) que exige los escalones `{10,15,20,25,30,50,70,100,120,150,170,200,300,360}` J → falla con la actual `{2,3,5,7,10,20,30,50,70,100,150,200,360}`.
- [x] 1.2 GREEN: actualizar la fuente única (frontend `energySteps.ts` + backend `sim-core`) y mantener ambas alineadas.
- [x] 1.3 Verificar: `cargo test` + `pnpm test`.

## 2. Energía por defecto por categoría (Caso 2)
- [x] 2.1 RED: test que exige Adulto 200 J, Pediátrico 100 J, SYNC Adulto 120 J, SYNC Ped 25 J → falla (hoy 200 fijo).
- [x] 2.2 GREEN: `sim-core` + `protocol` recalculan la energía por defecto al cambiar de categoría/modo SYNC.
- [x] 2.3 Verificar tests.

## 3. Modo de marcapasos por defecto (Caso 3)
- [x] 3.1 RED: test que exige modo por defecto **Demanda** al entrar en Marcap → falla (hoy `Fijo`).
- [x] 3.2 GREEN: añadir el modo al estado del marcap (`sim-core`/`protocol`) y consumirlo en `PacerPanel.tsx` con defecto Demanda.
- [x] 3.3 Verificar tests.

## 4. Rango y paso del marcapasos (Caso 4)
- [x] 4.1 RED: test que exige rate 30–210 ppm (def 70) y output 0–200 mA (def 30, paso 5 mA) → falla (hoy rate 40–170).
- [x] 4.2 GREEN: actualizar constantes/steppers en `PacerPanel.tsx` (y `sim-core` si procede).
- [x] 4.3 Verificar tests.

## 5. Categoría Neonate (Caso 5)
- [x] 5.1 RED: test que exige tres categorías (`Adult`/`Pediatric`/`Neonate`) → falla (hoy dos).
- [x] 5.2 GREEN: añadir `Neonate` en `protocol` (`PatientProfile`), `sim-core` (energía/límites) y el selector `PatientProfile.tsx`.
- [x] 5.3 Verificar tests.

## 6. Prompts de voz del DEA (Caso 6)
- [x] 6.1 RED: test que exige los 8 prompts concretos → falla (hoy genéricos).
- [x] 6.2 GREEN: implementar los 8 mensajes (ES) en el flujo DEA (`sim-core`) y mostrarlos en `DeaPanel.tsx`.
- [x] 6.3 Verificar tests.

## 7. Fidelidad de menús (Caso 7)
- [x] 7.1 RED: tests que exigen el Menú principal (`menu-06`) y el modal Registro Rescate (`menu-05`).
- [x] 7.2 GREEN: implementar ambos en `QuickActions.tsx` y componentes nuevos, con tokens y textos ES; ítems fuera de alcance no operativos.
- [x] 7.3 Verificar con capturas (`just shots`) contra las fotos de referencia.

## 8. Cierre
- [x] 8.1 `docs/manual-fidelity.md`.
- [x] 8.2 Puertas: `pnpm typecheck/lint/test/build` + `just check`.
- [x] 8.3 PR a `development` (gitflow, squash); `openspec archive manual-fidelity` (aplica delta a `simulation-core` y `ui-chassis`).
