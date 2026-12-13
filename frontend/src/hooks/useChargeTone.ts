/**
 * Hook para audio de carga/descarga usando Web Audio API.
 * - startChargeTone(): oscilador ascendente 400->1200 Hz durante Charging.
 * - stopChargeTone(): detiene el tono.
 * - playShockBeep(): beep corto al entregar shock.
 * - Fallback silencioso en tests (sin AudioContext).
 *
 * AudioContext se crea lazy y se resume en primer gesto del usuario.
 */

export interface ChargeToneControls {
  /** Inicia tono ascendente de carga (400->1200 Hz). */
  startChargeTone: () => void;
  /** Detiene el tono de carga. */
  stopChargeTone: () => void;
  /** Reproduce beep de descarga. */
  playShockBeep: () => void;
  /** Indica si el tono de carga está sonando. */
  isTonePlaying: () => boolean;
}

interface AudioContextLike {
  state: string;
  currentTime: number;
  resume: () => Promise<void>;
  createOscillator: () => OscillatorNodeLike;
  createGain: () => GainNodeLike;
  destination: unknown;
  close: () => Promise<void>;
}

interface OscillatorNodeLike {
  type: string;
  frequency: {
    setValueAtTime: (value: number, startTime: number) => void;
    linearRampToValueAtTime: (value: number, endTime: number) => void;
    value: number;
  };
  connect: (dest: unknown) => void;
  start: (when?: number) => void;
  stop: (when?: number) => void;
  disconnect: () => void;
  onended: (() => void) | null;
}

interface GainNodeLike {
  gain: {
    setValueAtTime: (value: number, startTime: number) => void;
    linearRampToValueAtTime: (value: number, endTime: number) => void;
    value: number;
  };
  connect: (dest: unknown) => void;
  disconnect: () => void;
}

let sharedContext: AudioContextLike | null = null;
let activeOscillator: OscillatorNodeLike | null = null;
let activeGain: GainNodeLike | null = null;
let chargeRearmTimer: ReturnType<typeof setInterval> | null = null;

const CHARGE_RAMP_SECONDS = 3;
const CHARGE_FREQ_START = 400;
const CHARGE_FREQ_END = 1200;

function getAudioContext(): AudioContextLike | null {
  if (sharedContext) return sharedContext;
  const Ctor = (globalThis as unknown as { AudioContext?: new () => AudioContextLike; webkitAudioContext?: new () => AudioContextLike }).AudioContext
    ?? (globalThis as unknown as { webkitAudioContext?: new () => AudioContextLike }).webkitAudioContext;
  if (!Ctor) return null;
  try {
    sharedContext = new Ctor();
    return sharedContext;
  } catch {
    return null;
  }
}

function ensureResumed(ctx: AudioContextLike): void {
  if (ctx.state === 'suspended') {
    void ctx.resume().catch(() => undefined);
  }
}

export function startChargeTone(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  ensureResumed(ctx);
  stopChargeTone();

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(CHARGE_FREQ_START, ctx.currentTime);
  osc.frequency.linearRampToValueAtTime(CHARGE_FREQ_END, ctx.currentTime + CHARGE_RAMP_SECONDS);
  gain.gain.setValueAtTime(0.15, ctx.currentTime);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start();
  activeOscillator = osc;
  activeGain = gain;

  // Re-armado: si la carga dura más que la rampa (3 s), reinicia la rampa cada
  // ciclo para que el tono siga ascendiendo en bucle mientras dure Charging.
  if (chargeRearmTimer !== null) {
    globalThis.clearInterval(chargeRearmTimer);
    chargeRearmTimer = null;
  }
  chargeRearmTimer = globalThis.setInterval(() => {
    if (!activeOscillator) return;
    const c = getAudioContext();
    if (!c) return;
    const t = c.currentTime;
    activeOscillator.frequency.setValueAtTime(CHARGE_FREQ_START, t);
    activeOscillator.frequency.linearRampToValueAtTime(CHARGE_FREQ_END, t + CHARGE_RAMP_SECONDS);
  }, CHARGE_RAMP_SECONDS * 1000);
}

export function stopChargeTone(): void {
  if (chargeRearmTimer !== null) {
    globalThis.clearInterval(chargeRearmTimer);
    chargeRearmTimer = null;
  }
  if (activeOscillator) {
    try {
      activeOscillator.stop();
      activeOscillator.disconnect();
    } catch {
      // ya detenido
    }
    activeOscillator = null;
  }
  if (activeGain) {
    try {
      activeGain.disconnect();
    } catch {
      // ya desconectado
    }
    activeGain = null;
  }
}

export function playShockBeep(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  ensureResumed(ctx);

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'square';
  osc.frequency.setValueAtTime(880, ctx.currentTime);
  gain.gain.setValueAtTime(0.2, ctx.currentTime);
  gain.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.15);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + 0.15);
}

export function isTonePlaying(): boolean {
  return activeOscillator !== null;
}

/** Resetea estado interno (para tests). */
export function _resetChargeToneState(): void {
  stopChargeTone();
  sharedContext = null;
}

/**
 * Hook React que expone controles de audio de carga/descarga.
 * Los controles son funciones estables (referencia a módulo).
 */
export function useChargeTone(): ChargeToneControls {
  // Las funciones son estables a nivel módulo; no necesitan useMemo/useCallback.
  return {
    startChargeTone,
    stopChargeTone,
    playShockBeep,
    isTonePlaying,
  };
}
