import { cleanup, renderHook, act } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  useChargeTone,
  startChargeTone,
  stopChargeTone,
  playShockBeep,
  isTonePlaying,
  _resetChargeToneState,
} from './useChargeTone';

// Mock Web Audio API for jsdom
class MockOscillatorNode {
  type = 'sine';
  frequency = {
    value: 440,
    setValueAtTime: vi.fn(),
    linearRampToValueAtTime: vi.fn(),
  };
  connected = false;
  started = false;
  stopped = false;
  onended: (() => void) | null = null;

  connect = vi.fn(() => { this.connected = true; });
  disconnect = vi.fn(() => { this.connected = false; });
  start = vi.fn(() => { this.started = true; });
  stop = vi.fn(() => { this.stopped = true; });
}

class MockGainNode {
  gain = {
    value: 1,
    setValueAtTime: vi.fn(),
    linearRampToValueAtTime: vi.fn(),
  };
  connected = false;
  connect = vi.fn(() => { this.connected = true; });
  disconnect = vi.fn(() => { this.connected = false; });
}

class MockAudioContext {
  state = 'running';
  currentTime = 0;
  destination = {};
  resume = vi.fn(async () => { this.state = 'running'; });
  close = vi.fn(async () => {});
  createOscillator = vi.fn(() => new MockOscillatorNode());
  createGain = vi.fn(() => new MockGainNode());
}

describe('useChargeTone (bloque 4.3)', () => {
  let mockCtx: MockAudioContext;

  beforeEach(() => {
    _resetChargeToneState();
    mockCtx = new MockAudioContext();
    (globalThis as unknown as { AudioContext: unknown }).AudioContext = class {
      constructor() {
        return mockCtx;
      }
    } as unknown as typeof AudioContext;
  });

  afterEach(() => {
    cleanup();
    _resetChargeToneState();
    delete (globalThis as unknown as { AudioContext?: unknown }).AudioContext;
  });

  it('startChargeTone crea oscilador y lo inicia', () => {
    startChargeTone();

    expect(mockCtx.createOscillator).toHaveBeenCalledTimes(1);
    expect(mockCtx.createGain).toHaveBeenCalledTimes(1);
    const osc = mockCtx.createOscillator.mock.results[0].value as MockOscillatorNode;
    expect(osc.start).toHaveBeenCalled();
    expect(osc.frequency.setValueAtTime).toHaveBeenCalledWith(400, 0);
    expect(osc.frequency.linearRampToValueAtTime).toHaveBeenCalledWith(1200, 3);
    expect(isTonePlaying()).toBe(true);
  });

  it('stopChargeTone detiene el oscilador activo', () => {
    startChargeTone();
    expect(isTonePlaying()).toBe(true);

    stopChargeTone();

    const osc = mockCtx.createOscillator.mock.results[0].value as MockOscillatorNode;
    expect(osc.stop).toHaveBeenCalled();
    expect(osc.disconnect).toHaveBeenCalled();
    expect(isTonePlaying()).toBe(false);
  });

  it('startChargeTone detiene tono anterior antes de iniciar uno nuevo', () => {
    startChargeTone();
    const firstOsc = mockCtx.createOscillator.mock.results[0].value as MockOscillatorNode;

    startChargeTone();

    expect(firstOsc.stop).toHaveBeenCalled();
    expect(mockCtx.createOscillator).toHaveBeenCalledTimes(2);
    expect(isTonePlaying()).toBe(true);
  });

  it('playShockBeep crea oscilador corto y lo detiene', () => {
    playShockBeep();

    expect(mockCtx.createOscillator).toHaveBeenCalledTimes(1);
    const osc = mockCtx.createOscillator.mock.results[0].value as MockOscillatorNode;
    expect(osc.type).toBe('square');
    expect(osc.frequency.setValueAtTime).toHaveBeenCalledWith(880, 0);
    expect(osc.start).toHaveBeenCalled();
    expect(osc.stop).toHaveBeenCalledWith(0.15);
  });

  it('no lanza error si AudioContext no está disponible (fallback silencioso)', () => {
    _resetChargeToneState();
    delete (globalThis as unknown as { AudioContext?: unknown }).AudioContext;

    expect(() => startChargeTone()).not.toThrow();
    expect(() => stopChargeTone()).not.toThrow();
    expect(() => playShockBeep()).not.toThrow();
    expect(isTonePlaying()).toBe(false);
  });

  it('resume() se llama si el contexto está suspended', () => {
    mockCtx.state = 'suspended';
    startChargeTone();

    expect(mockCtx.resume).toHaveBeenCalled();
  });

  it('useChargeTone expone controles estables', () => {
    const { result } = renderHook(() => useChargeTone());

    expect(typeof result.current.startChargeTone).toBe('function');
    expect(typeof result.current.stopChargeTone).toBe('function');
    expect(typeof result.current.playShockBeep).toBe('function');
    expect(typeof result.current.isTonePlaying).toBe('function');
  });

  it('useChargeTone controles funcionan (start/stop)', () => {
    const { result } = renderHook(() => useChargeTone());

    act(() => {
      result.current.startChargeTone();
    });
    expect(result.current.isTonePlaying()).toBe(true);

    act(() => {
      result.current.stopChargeTone();
    });
    expect(result.current.isTonePlaying()).toBe(false);
  });

  it('re-arma la rampa cada 3s mientras la carga sigue activa (loop determinista)', () => {
    vi.useFakeTimers();
    try {
      startChargeTone();
      const osc = mockCtx.createOscillator.mock.results[0].value as MockOscillatorNode;
      expect(osc.frequency.setValueAtTime).toHaveBeenCalledTimes(1);
      expect(osc.frequency.linearRampToValueAtTime).toHaveBeenCalledTimes(1);

      act(() => {
        vi.advanceTimersByTime(3000);
      });
      // re-armado: nueva rampa 400->1200
      expect(osc.frequency.setValueAtTime).toHaveBeenCalledTimes(2);
      expect(osc.frequency.linearRampToValueAtTime).toHaveBeenCalledTimes(2);
      expect(osc.frequency.setValueAtTime).toHaveBeenLastCalledWith(400, 0);
      expect(osc.frequency.linearRampToValueAtTime).toHaveBeenLastCalledWith(1200, 3);

      act(() => {
        vi.advanceTimersByTime(3000);
      });
      expect(osc.frequency.setValueAtTime).toHaveBeenCalledTimes(3);

      // stop limpia el loop
      stopChargeTone();
      act(() => {
        vi.advanceTimersByTime(6000);
      });
      expect(osc.frequency.setValueAtTime).toHaveBeenCalledTimes(3);
    } finally {
      vi.useRealTimers();
    }
  });
});
