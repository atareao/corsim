import { cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { useTherapy } from './useTherapy';
import type { RoomState } from '../generated/RoomState';
import type { ClientCommand } from '../generated/ClientCommand';

describe('useTherapy (bloque 4.1)', () => {
  afterEach(() => cleanup());

  const mockSendCommand = vi.fn<(command: ClientCommand) => Promise<void>>(
    async () => undefined,
  );

  function makeRoomState(overrides: Partial<RoomState> = {}): RoomState {
    return {
      rhythm: 'Sinusal',
      accessory: 'Elect',
      patientProfile: 'Adult',
      energy: { joules: 200 },
      chargeState: 'Idle',
      timeTicks: 0n,
      hrPpm: 80,
      spo2Percent: 98,
      respRpm: 16,
      therapyMode: 'none',
      deaState: null,
      manualState: null,
      pacerState: null,
      alarmLimits: { hr: [120, 50], spo2: [100, 90], resp: [30, 8] },
      frozen: false,
      ...overrides,
    };
  }

  it('devuelve estado por defecto cuando roomState es null', () => {
    const { result } = renderHook(() => useTherapy(null, mockSendCommand));

    expect(result.current.therapy).toEqual({
      mode: 'none',
      deaState: null,
      manualState: null,
      pacerState: null,
      accessory: 'Elect',
      energyJoules: 200,
      chargeState: 'Idle',
    });
  });

  it('deriva therapyMode, accessory, energyJoules, chargeState de RoomState', () => {
    const state = makeRoomState({
      therapyMode: 'manual',
      accessory: 'Parche',
      energy: { joules: 300 },
      chargeState: 'Charging',
    });

    const { result } = renderHook(() => useTherapy(state, mockSendCommand));

    expect(result.current.therapy.mode).toBe('manual');
    expect(result.current.therapy.accessory).toBe('Parche');
    expect(result.current.therapy.energyJoules).toBe(300);
    expect(result.current.therapy.chargeState).toBe('Charging');
  });

  it('expone deaState cuando modo DEA', () => {
    const state = makeRoomState({
      therapyMode: 'dea',
      deaState: { state: 'analyzing', shockCount: 0, isShockable: true },
    });

    const { result } = renderHook(() => useTherapy(state, mockSendCommand));

    expect(result.current.therapy.deaState).toEqual({
      state: 'analyzing',
      shockCount: 0,
      isShockable: true,
    });
  });

  it('expone manualState cuando modo Manual', () => {
    const state = makeRoomState({
      therapyMode: 'manual',
      manualState: { energyJ: 200, chargeState: 'idle', sync: false, impedanceOhm: 51 },
    });

    const { result } = renderHook(() => useTherapy(state, mockSendCommand));

    expect(result.current.therapy.manualState).toEqual({
      energyJ: 200,
      chargeState: 'idle',
      sync: false,
      impedanceOhm: 51,
    });
  });

  it('expone pacerState cuando modo Pacer', () => {
    const state = makeRoomState({
      therapyMode: 'pacer',
      pacerState: { mode: 'Demanda', ratePpm: 70, outputMa: 30, enabled: true, capture: false, ecgElectrodesWarning: false },
    });

    const { result } = renderHook(() => useTherapy(state, mockSendCommand));

    expect(result.current.therapy.pacerState).toEqual({
      mode: 'Demanda',
      ratePpm: 70,
      outputMa: 30,
      enabled: true,
      capture: false,
      ecgElectrodesWarning: false,
    });
  });

  it('sendTherapyCommand.setTherapyMode envía comando correcto', async () => {
    const state = makeRoomState();
    const { result } = renderHook(() => useTherapy(state, mockSendCommand));

    await result.current.sendTherapyCommand.setTherapyMode('dea');

    expect(mockSendCommand).toHaveBeenCalledWith({ type: 'setTherapyMode', mode: 'dea' });
  });

  it('sendTherapyCommand.deaStartAnalysis envía comando correcto', async () => {
    const state = makeRoomState({ therapyMode: 'dea' });
    const { result } = renderHook(() => useTherapy(state, mockSendCommand));

    await result.current.sendTherapyCommand.deaStartAnalysis();

    expect(mockSendCommand).toHaveBeenCalledWith({ type: 'deaStartAnalysis' });
  });

  it('sendTherapyCommand.setManualEnergy envía comando con joules correcto', async () => {
    const state = makeRoomState({ therapyMode: 'manual' });
    const { result } = renderHook(() => useTherapy(state, mockSendCommand));

    await result.current.sendTherapyCommand.setManualEnergy(150);

    expect(mockSendCommand).toHaveBeenCalledWith({ type: 'setManualEnergy', joules: 150 });
  });

  it('sendTherapyCommand.setManualSync envía comando con sync correcto', async () => {
    const state = makeRoomState({ therapyMode: 'manual' });
    const { result } = renderHook(() => useTherapy(state, mockSendCommand));

    await result.current.sendTherapyCommand.setManualSync(true);

    expect(mockSendCommand).toHaveBeenCalledWith({ type: 'setManualSync', sync: true });
  });

  it('sendTherapyCommand.setPacerMode envía comando con modo correcto', async () => {
    const state = makeRoomState({ therapyMode: 'pacer' });
    const { result } = renderHook(() => useTherapy(state, mockSendCommand));

    await result.current.sendTherapyCommand.setPacerMode('Fijo');

    expect(mockSendCommand).toHaveBeenCalledWith({ type: 'setPacerMode', mode: 'Fijo' });
  });

  it('sendTherapyCommand.setPacerRate envía comando con rate correcto', async () => {
    const state = makeRoomState({ therapyMode: 'pacer' });
    const { result } = renderHook(() => useTherapy(state, mockSendCommand));

    await result.current.sendTherapyCommand.setPacerRate(80);

    expect(mockSendCommand).toHaveBeenCalledWith({ type: 'setPacerRate', ratePpm: 80 });
  });

  it('sendTherapyCommand.setPacerOutput envía comando con output correcto', async () => {
    const state = makeRoomState({ therapyMode: 'pacer' });
    const { result } = renderHook(() => useTherapy(state, mockSendCommand));

    await result.current.sendTherapyCommand.setPacerOutput(50);

    expect(mockSendCommand).toHaveBeenCalledWith({ type: 'setPacerOutput', outputMa: 50 });
  });

  it('sendTherapyCommand.setPacerEnabled envía comando con enabled correcto', async () => {
    const state = makeRoomState({ therapyMode: 'pacer' });
    const { result } = renderHook(() => useTherapy(state, mockSendCommand));

    await result.current.sendTherapyCommand.setPacerEnabled(false);

    expect(mockSendCommand).toHaveBeenCalledWith({ type: 'setPacerEnabled', enabled: false });
  });
});
