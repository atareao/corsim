import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { PatientProfile } from './PatientProfile';
import { RoomStateContext, SendCommandContext } from '../../hooks/useRoom';
import type { RoomStreamState } from '../../hooks/useRoomStream';

function makeRoomState(overrides: Partial<RoomStreamState> = {}): RoomStreamState {
  return {
    state: {
      rhythm: 'Sinusal',
      accessory: 'Elect',
      patientProfile: 'Adult',
      energy: { joules: 200 },
      chargeState: 'Idle',
      timeTicks: 0n,
      hrPpm: 80,
      spo2Percent: 98,
      respRpm: 16,
      therapyMode: 'manual',
      deaState: null,
      manualState: { energyJ: 200, chargeState: 'idle', sync: false, impedanceOhm: 51 },
      pacerState: null,
      alarmLimits: { hr: [120, 50], spo2: [100, 90], resp: [30, 8] },
      frozen: false,
    },
    logs: [],
    connection: 'open',
    errorMessage: null,
    alarms: [],
    alarmLimits: null,
    ...overrides,
  };
}

describe('PatientProfile (Caso 5)', () => {
  afterEach(() => cleanup());

  it('muestra las 3 categorías y selecciona Neon.', () => {
    const onChange = vi.fn();
    render(<PatientProfile onChange={onChange} />);

    const trigger = screen.getByTestId('patient-profile');
    expect(trigger).toHaveTextContent('Adulto');
    fireEvent.click(trigger);

    fireEvent.click(screen.getByTestId('patient-profile-option-Neonate'));
    expect(onChange).toHaveBeenCalledWith('Neonate');
    expect(screen.getByTestId('patient-profile')).toHaveTextContent('Neon.');
    expect(screen.getByTestId('patient-profile')).toHaveAttribute('data-profile', 'Neonate');
  });

  it('funciona sin provider (fallback local)', () => {
    render(<PatientProfile />);
    const trigger = screen.getByTestId('patient-profile');
    expect(trigger).toHaveAttribute('data-profile', 'Adult');
    fireEvent.click(trigger);
    fireEvent.click(screen.getByTestId('patient-profile-option-Pediatric'));
    expect(screen.getByTestId('patient-profile')).toHaveTextContent('Ped.');
  });

  it('lee el perfil de la sala y envía setPatientProfile al elegir', async () => {
    const sendCommand = vi.fn(async () => undefined);
    const room = makeRoomState();

    render(
      <SendCommandContext.Provider value={sendCommand}>
        <RoomStateContext.Provider value={room}>
          <PatientProfile />
        </RoomStateContext.Provider>
      </SendCommandContext.Provider>,
    );

    const trigger = screen.getByTestId('patient-profile');
    expect(trigger).toHaveAttribute('data-profile', 'Adult');
    expect(trigger).toHaveTextContent('Adulto');

    fireEvent.click(trigger);
    fireEvent.click(screen.getByTestId('patient-profile-option-Pediatric'));

    expect(sendCommand).toHaveBeenCalledWith({ type: 'setPatientProfile', profile: 'Pediatric' });
  });

  it('Escape cierra el menú y devuelve el foco al trigger', () => {
    render(<PatientProfile />);
    const trigger = screen.getByTestId('patient-profile');
    fireEvent.click(trigger);
    expect(screen.getByTestId('patient-profile-options')).toBeInTheDocument();

    fireEvent.keyDown(document, { key: 'Escape' });

    expect(screen.queryByTestId('patient-profile-options')).not.toBeInTheDocument();
    expect(document.activeElement).toBe(trigger);
  });

  it('clic fuera del menú lo cierra', () => {
    render(
      <div>
        <PatientProfile />
        <button type="button" data-testid="outside-button">fuera</button>
      </div>,
    );
    fireEvent.click(screen.getByTestId('patient-profile'));
    expect(screen.getByTestId('patient-profile-options')).toBeInTheDocument();

    fireEvent.mouseDown(screen.getByTestId('outside-button'));

    expect(screen.queryByTestId('patient-profile-options')).not.toBeInTheDocument();
  });

  it('refleja perfil Neon. vindo de la sala', () => {
    const room = makeRoomState({
      state: { ...makeRoomState().state!, patientProfile: 'Neonate' },
    });
    render(
      <RoomStateContext.Provider value={room}>
        <PatientProfile />
      </RoomStateContext.Provider>,
    );
    expect(screen.getByTestId('patient-profile')).toHaveTextContent('Neon.');
    expect(screen.getByTestId('patient-profile')).toHaveAttribute('data-profile', 'Neonate');
  });
});
