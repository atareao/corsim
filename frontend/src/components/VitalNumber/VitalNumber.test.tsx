import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { colors } from '../../theme/tokens';
import { VitalNumber } from './VitalNumber';

describe('VitalNumber (bloque 6: numéricos clínicos)', () => {
  afterEach(() => cleanup());

  // 6.1 HR con límites de alarma 120/50 ppm
  describe('HR (Frecuencia cardiaca)', () => {
    it('muestra valor normal en verde cuando está entre 50 y 120 ppm', () => {
      render(<VitalNumber channel="hr" value={80} />);

      const valueEl = screen.getByTestId('vital-hr-value');
      expect(valueEl).toHaveTextContent('80');
      expect(valueEl).toHaveStyle({ color: colors.ecg });
    });

    it('muestra alarma crítica (rojo) cuando HR > 120 ppm', () => {
      render(<VitalNumber channel="hr" value={130} />);

      const valueEl = screen.getByTestId('vital-hr-value');
      expect(valueEl).toHaveTextContent('130');
      expect(valueEl).toHaveStyle({ color: colors.alarmCritical });
    });

    it('muestra alarma crítica (rojo) cuando HR < 50 ppm', () => {
      render(<VitalNumber channel="hr" value={40} />);

      const valueEl = screen.getByTestId('vital-hr-value');
      expect(valueEl).toHaveTextContent('40');
      expect(valueEl).toHaveStyle({ color: colors.alarmCritical });
    });

    it('muestra etiqueta "HR" y unidad "ppm"', () => {
      render(<VitalNumber channel="hr" value={80} />);

      expect(screen.getByTestId('vital-hr-label')).toHaveTextContent('HR');
      expect(screen.getByTestId('vital-hr-unit')).toHaveTextContent('ppm');
    });

    it('muestra "--" cuando value es null/undefined', () => {
      render(<VitalNumber channel="hr" value={null} />);

      expect(screen.getByTestId('vital-hr-value')).toHaveTextContent('--');
    });
  });

  // 6.1 SpO2 con rango 90–100%
  describe('SpO2 (Saturación de oxígeno)', () => {
    it('muestra valor normal en cian cuando está entre 90 y 100%', () => {
      render(<VitalNumber channel="spo2" value={98} />);

      const valueEl = screen.getByTestId('vital-spo2-value');
      expect(valueEl).toHaveTextContent('98');
      expect(valueEl).toHaveStyle({ color: colors.spo2 });
    });

    it('muestra alarma crítica (rojo) cuando SpO2 < 90%', () => {
      render(<VitalNumber channel="spo2" value={85} />);

      const valueEl = screen.getByTestId('vital-spo2-value');
      expect(valueEl).toHaveTextContent('85');
      expect(valueEl).toHaveStyle({ color: colors.alarmCritical });
    });

    it('muestra alarma crítica (rojo) cuando SpO2 > 100% (inválido)', () => {
      render(<VitalNumber channel="spo2" value={101} />);

      const valueEl = screen.getByTestId('vital-spo2-value');
      expect(valueEl).toHaveTextContent('101');
      expect(valueEl).toHaveStyle({ color: colors.alarmCritical });
    });

    it('muestra etiqueta "Plet" y unidad "%"', () => {
      render(<VitalNumber channel="spo2" value={98} />);

      expect(screen.getByTestId('vital-spo2-label')).toHaveTextContent('Plet');
      expect(screen.getByTestId('vital-spo2-unit')).toHaveTextContent('%');
    });

    it('muestra "--" cuando value es 0 (no medible)', () => {
      render(<VitalNumber channel="spo2" value={0} />);
      expect(screen.getByTestId('vital-spo2-value')).toHaveTextContent('--');
    });

    it('muestra "--" cuando value es null', () => {
      render(<VitalNumber channel="spo2" value={null} />);
      expect(screen.getByTestId('vital-spo2-value')).toHaveTextContent('--');
    });
  });

  // 6.1 Resp con límites 30/8 rpm
  describe('Resp (Frecuencia respiratoria)', () => {
    it('muestra valor normal en amarillo cuando está entre 8 y 30 rpm', () => {
      render(<VitalNumber channel="resp" value={16} />);

      const valueEl = screen.getByTestId('vital-resp-value');
      expect(valueEl).toHaveTextContent('16');
      expect(valueEl).toHaveStyle({ color: colors.resp });
    });

    it('muestra alarma crítica (rojo) cuando Resp > 30 rpm', () => {
      render(<VitalNumber channel="resp" value={35} />);

      const valueEl = screen.getByTestId('vital-resp-value');
      expect(valueEl).toHaveTextContent('35');
      expect(valueEl).toHaveStyle({ color: colors.alarmCritical });
    });

    it('muestra alarma crítica (rojo) cuando Resp < 8 rpm', () => {
      render(<VitalNumber channel="resp" value={5} />);

      const valueEl = screen.getByTestId('vital-resp-value');
      expect(valueEl).toHaveTextContent('5');
      expect(valueEl).toHaveStyle({ color: colors.alarmCritical });
    });

    it('muestra etiqueta "Resp Autom II" y unidad "rpm"', () => {
      render(<VitalNumber channel="resp" value={16} />);

      expect(screen.getByTestId('vital-resp-label')).toHaveTextContent('Resp Autom II');
      expect(screen.getByTestId('vital-resp-unit')).toHaveTextContent('rpm');
    });

    it('muestra "--" cuando value es null/undefined', () => {
      render(<VitalNumber channel="resp" value={null} />);

      expect(screen.getByTestId('vital-resp-value')).toHaveTextContent('--');
    });
  });

  // 6.3 Etiquetas/unidades/ganancia según terminología del equipo
  describe('Etiquetas, unidades y ganancia fieles al dispositivo', () => {
    it('ECG muestra ganancia "1 mV" y fuente de señal', () => {
      render(<VitalNumber channel="hr" value={80} gain="1 mV" signalSource="Elect" />);

      expect(screen.getByTestId('vital-hr-gain')).toHaveTextContent('1 mV');
      expect(screen.getByTestId('vital-hr-source')).toHaveTextContent('Elect');
    });

    it('SpO2 muestra ganancia y fuente Parche/Palas con "x2"', () => {
      render(<VitalNumber channel="spo2" value={98} gain="x2" signalSource="Parche" />);

      expect(screen.getByTestId('vital-spo2-gain')).toHaveTextContent('x2');
      expect(screen.getByTestId('vital-spo2-source')).toHaveTextContent('Parche');
    });

    it('Resp muestra ganancia y fuente', () => {
      render(<VitalNumber channel="resp" value={16} gain="x2" signalSource="Palas" />);

      expect(screen.getByTestId('vital-resp-gain')).toHaveTextContent('x2');
      expect(screen.getByTestId('vital-resp-source')).toHaveTextContent('Palas');
    });
  });

  // Accesibilidad y estructura
  describe('Estructura y accesibilidad', () => {
    it('cada numérico tiene testid único por canal', () => {
      render(<VitalNumber channel="hr" value={80} />);
      expect(screen.getByTestId('vital-hr')).toBeInTheDocument();

      render(<VitalNumber channel="spo2" value={98} />);
      expect(screen.getByTestId('vital-spo2')).toBeInTheDocument();

      render(<VitalNumber channel="resp" value={16} />);
      expect(screen.getByTestId('vital-resp')).toBeInTheDocument();
    });

    it('usa tipografía numérica grande (tokens)', () => {
      render(<VitalNumber channel="hr" value={80} />);
      const valueEl = screen.getByTestId('vital-hr-value');
      expect(valueEl).toHaveStyle({ fontSize: '48px' });
    });

    // a11y: alarma anunciable
    describe('ARIA live region para alarmas', () => {
      it('tiene role="status" y aria-live="polite" en estado normal', () => {
        render(<VitalNumber channel="hr" value={80} />);

        const container = screen.getByTestId('vital-hr');
        expect(container).toHaveAttribute('role', 'status');
        expect(container).toHaveAttribute('aria-live', 'polite');
        expect(container).toHaveAttribute('aria-atomic', 'true');
      });

      it('cambia a aria-live="assertive" en estado de alarma', () => {
        render(<VitalNumber channel="hr" value={130} />);

        const container = screen.getByTestId('vital-hr');
        expect(container).toHaveAttribute('aria-live', 'assertive');
      });

      it('incluye texto de alarma en una sola live region cuando hay alarma', () => {
        render(<VitalNumber channel="hr" value={130} />);

        const container = screen.getByTestId('vital-hr');
        expect(container).toHaveAttribute('aria-live', 'assertive');
        expect(screen.getByText('Alarma: HR 130 ppm, fuera de rango')).toBeInTheDocument();
      });

      it('usa aria-live polite y no anuncia alarma en valor normal', () => {
        render(<VitalNumber channel="hr" value={80} />);

        const container = screen.getByTestId('vital-hr');
        expect(container).toHaveAttribute('aria-live', 'polite');
        expect(screen.queryByText(/fuera de rango/)).not.toBeInTheDocument();
      });
    });
  });
});