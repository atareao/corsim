/**
 * Acciones DOM reales del dial de navegación (WS-3), separadas de
 * `MonitorPage` para que ese fichero solo exporte componentes (fast-refresh)
 * y para poder testearlas de forma aislada. La telemetría (`logEvent`
 * DialRotate/DialPress) la emite `MonitorPage`; aquí solo va el efecto DOM.
 */

interface ValueTrackerLike {
  setValue: (value: string) => void;
  getValue: () => string;
}

/**
 * Navegación real del dial en el menú principal: mueve el foco entre los
 * botones habilitados de `[data-testid="main-menu-panel"]` (siguiente o
 * anterior según el signo de `delta`, con envolvente). Devuelve `true` si
 * enfocó un botón.
 */
export function focusMenuButtonByDial(delta: number): boolean {
  const panel = document.querySelector('[data-testid="main-menu-panel"]');
  if (!panel) return false;
  const buttons = Array.from(panel.querySelectorAll<HTMLButtonElement>('button:not([disabled])'));
  if (buttons.length === 0) return false;
  const active = document.activeElement;
  const currentIndex = active ? buttons.findIndex((b) => b === active) : -1;
  const step = delta > 0 ? 1 : -1;
  const nextIndex =
    currentIndex === -1
      ? step > 0
        ? 0
        : buttons.length - 1
      : (currentIndex + step + buttons.length) % buttons.length;
  buttons[nextIndex].focus();
  return true;
}

/** Press del dial en menú: pulsa el botón enfocado dentro del panel, si lo hay. */
export function clickFocusedMenuButton(): boolean {
  const panel = document.querySelector('[data-testid="main-menu-panel"]');
  if (!panel) return false;
  const active = document.activeElement;
  if (active instanceof HTMLButtonElement && panel.contains(active) && !active.disabled) {
    active.click();
    return true;
  }
  return false;
}

/**
 * Rotate del dial en límites de alarma: si el elemento enfocado es un
 * `input[type=number]` dentro del modal de límites, aplica
 * `stepUp`/`stepDown` según `delta` y dispara `input` (bubbles) con el
 * setter nativo para que React registre el cambio (el tracker de React
 * podría considerar el valor ya aplicado tras `step*`).
 */
export function stepFocusedAlarmInput(delta: number): boolean {
  const modal = document.querySelector('[data-testid="alarm-limits-modal"]');
  if (!modal) return false;
  const active = document.activeElement;
  if (!(active instanceof HTMLInputElement) || active.type !== 'number' || !modal.contains(active)) {
    return false;
  }
  const before = active.value;
  if (delta > 0) active.stepUp();
  else active.stepDown();
  let target = active.value;
  if (target === before && before !== '') {
    // Plataformas sin `stepUp` efectivo (p. ej. jsdom): paso manual ±step.
    const current = Number(before);
    const stepSize = Number(active.step) || 1;
    if (Number.isFinite(current)) {
      target = String(delta > 0 ? current + stepSize : current - stepSize);
    }
  } else if (target === before) {
    const stepSize = Number(active.step) || 1;
    target = String(delta > 0 ? stepSize : -stepSize);
  }
  const tracker = (active as unknown as { _valueTracker?: ValueTrackerLike })._valueTracker;
  tracker?.setValue(before);
  const nativeSetter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
  nativeSetter?.call(active, target);
  active.dispatchEvent(new Event('input', { bubbles: true }));
  active.dispatchEvent(new Event('change', { bubbles: true }));
  return true;
}

/** Press del dial en límites de alarma: pulsa «Confirmar» si está habilitado. */
export function clickAlarmLimitsConfirm(): boolean {
  const button = document.querySelector<HTMLButtonElement>('[data-testid="alarm-limits-confirm"]');
  if (!button || button.disabled) return false;
  button.click();
  return true;
}
