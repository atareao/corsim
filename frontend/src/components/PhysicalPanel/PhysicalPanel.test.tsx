import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { layout, responsive } from '../../theme/tokens';
import { PhysicalPanel } from './PhysicalPanel';

describe('PhysicalPanel (bloque 5)', () => {
  afterEach(() => cleanup());

  it('5.1 muestra Power, −, +, Charge, Shock (⚡), AED y dial en la columna', () => {
    render(<PhysicalPanel poweredOn onPowerToggle={vi.fn()} />);

    expect(screen.getByRole('button', { name: 'Encender/Apagar' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /aumentar energía/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /disminuir energía/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /charge/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /shock/i })).toBeInTheDocument();
    expect(screen.getByText(/⚡/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /aed/i })).toBeInTheDocument();
    expect(screen.getByTestId('nav-dial')).toBeInTheDocument();

    // Orden de la columna: Power, −, +, Charge, Shock, AED, dial
    const power = screen.getByRole('button', { name: 'Encender/Apagar' });
    const minus = screen.getByRole('button', { name: /disminuir energía/i });
    const plus = screen.getByRole('button', { name: /aumentar energía/i });
    const charge = screen.getByRole('button', { name: /charge/i });
    const shock = screen.getByRole('button', { name: /shock/i });
    const aed = screen.getByRole('button', { name: /aed/i });
    const dial = screen.getByTestId('nav-dial');
    const order = [power, minus, plus, charge, shock, aed, dial];
    for (let i = 1; i < order.length; i += 1) {
      expect(order[i - 1].compareDocumentPosition(order[i]) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    }
  });

  it('5.3 +/− recorren la escalera de energías y avisan con onSetEnergy', () => {
    const onSetEnergy = vi.fn();
    render(
      <PhysicalPanel
        poweredOn
        onPowerToggle={vi.fn()}
        energyJoules={200}
        onSetEnergy={onSetEnergy}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /aumentar energía/i }));
    expect(onSetEnergy).toHaveBeenCalledWith(300);

    fireEvent.click(screen.getByRole('button', { name: /disminuir energía/i }));
    expect(onSetEnergy).toHaveBeenCalledWith(170);
  });

  it('5.3 la energía se clava en los extremos y no avisa al pulsar en el límite', () => {
    const onSetEnergy = vi.fn();
    const { rerender } = render(
      <PhysicalPanel
        poweredOn
        onPowerToggle={vi.fn()}
        energyJoules={360}
        onSetEnergy={onSetEnergy}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /aumentar energía/i }));
    expect(onSetEnergy).not.toHaveBeenCalled();

    rerender(
      <PhysicalPanel
        poweredOn
        onPowerToggle={vi.fn()}
        energyJoules={10}
        onSetEnergy={onSetEnergy}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /disminuir energía/i }));
    expect(onSetEnergy).not.toHaveBeenCalled();
  });

  it('5.3 sin control externo, el valor mostrado sube/baja en la propia columna', () => {
    render(<PhysicalPanel poweredOn onPowerToggle={vi.fn()} />);

    expect(screen.getByTestId('physical-energy')).toHaveAttribute('data-energy', '200');

    fireEvent.click(screen.getByRole('button', { name: /aumentar energía/i }));
    expect(screen.getByTestId('physical-energy')).toHaveAttribute('data-energy', '300');

    fireEvent.click(screen.getByRole('button', { name: /disminuir energía/i }));
    expect(screen.getByTestId('physical-energy')).toHaveAttribute('data-energy', '200');
  });

  it('5.5 Charge muestra el estado de carga y Shock parpadea cuando está armado (Charged)', () => {
    const onCharge = vi.fn();
    const onShock = vi.fn();
    const { rerender } = render(
      <PhysicalPanel
        poweredOn
        onPowerToggle={vi.fn()}
        chargeState="Charging"
        onCharge={onCharge}
        onShock={onShock}
      />,
    );

    const charge = screen.getByRole('button', { name: /charge/i });
    const shock = screen.getByRole('button', { name: /shock/i });
    expect(charge).toHaveAttribute('data-charge-state', 'Charging');
    expect(shock).toHaveAttribute('data-armed', 'false');

    rerender(
      <PhysicalPanel
        poweredOn
        onPowerToggle={vi.fn()}
        chargeState="Charged"
        onCharge={onCharge}
        onShock={onShock}
      />,
    );

    expect(screen.getByRole('button', { name: /charge/i })).toHaveAttribute('data-charge-state', 'Charged');
    const armedShock = screen.getByRole('button', { name: /shock/i });
    expect(armedShock).toHaveAttribute('data-armed', 'true');
    expect(armedShock.style.animation).toContain('shock-flash');
  });

  it('Charge/ Shock / AED invocan sus callbacks', () => {
    const onCharge = vi.fn();
    const onShock = vi.fn();
    const onAedSelect = vi.fn();
    render(
      <PhysicalPanel
        poweredOn
        onPowerToggle={vi.fn()}
        onCharge={onCharge}
        onShock={onShock}
        onAedSelect={onAedSelect}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /charge/i }));
    fireEvent.click(screen.getByRole('button', { name: /shock/i }));
    fireEvent.click(screen.getByRole('button', { name: /aed/i }));

    expect(onCharge).toHaveBeenCalledTimes(1);
    expect(onShock).toHaveBeenCalledTimes(1);
    expect(onAedSelect).toHaveBeenCalledTimes(1);
  });
});

describe('PhysicalPanel responsive / touch (issue #17)', () => {
  afterEach(() => cleanup());

  it('controles operables >= 44x44 con touch-manipulation y sin selección', () => {
    render(<PhysicalPanel poweredOn onPowerToggle={vi.fn()} />);
    const min = 44;
    const styled = [
      screen.getByRole('button', { name: 'Encender/Apagar' }),
      screen.getByRole('button', { name: /disminuir energía/i }),
      screen.getByRole('button', { name: /aumentar energía/i }),
      screen.getByRole('button', { name: /charge/i }),
      screen.getByRole('button', { name: /shock/i }),
      screen.getByRole('button', { name: /aed/i }),
    ];
    for (const el of styled) {
      // minHeight/minWidth explícitos (o tamaño fijo >=44 en Shock)
      const h = parseFloat(el.style.minHeight || el.style.height || '0');
      const w = parseFloat(el.style.minWidth || el.style.width || '0');
      const effectiveH = el.style.minHeight ? h : h;
      const effectiveW = el.style.minWidth ? w : w;
      expect(effectiveH, el.getAttribute('aria-label') ?? '').toBeGreaterThanOrEqual(min);
      expect(effectiveW, el.getAttribute('aria-label') ?? '').toBeGreaterThanOrEqual(min);
      expect(el.style.touchAction).toBe('manipulation');
      expect(el.style.userSelect).toBe('none');
    }
    const dial = screen.getByTestId('nav-dial');
    expect(parseFloat(dial.style.minHeight || dial.style.height || '0')).toBeGreaterThanOrEqual(min);
    expect(parseFloat(dial.style.minWidth || dial.style.width || '0')).toBeGreaterThanOrEqual(min);
  });

  it('vertical (portrait): dock en rejilla compacta 2 columnas, controles no full-width', () => {
    render(<PhysicalPanel poweredOn onPowerToggle={vi.fn()} orientation="portrait" />);
    const panel = screen.getByTestId('physical-panel');
    expect(panel).toHaveAttribute('data-orientation', 'portrait');
    expect(panel.style.display).toBe('grid');
    expect(panel.style.gridTemplateColumns).toContain('repeat(2');
    expect(panel.style.maxHeight).toBe(responsive.portraitDockMaxHeight);
    expect(panel.style.flexBasis).not.toBe('28%');

    for (const el of [
      screen.getByRole('button', { name: 'Encender/Apagar' }),
      screen.getByRole('button', { name: /charge/i }),
      screen.getByRole('button', { name: /aed/i }),
    ]) {
      expect(el.style.width, el.getAttribute('aria-label') ?? '').not.toBe('100%');
      expect(parseFloat(el.style.width)).toBeLessThan(100);
      expect(parseFloat(el.style.minWidth)).toBeGreaterThanOrEqual(44);
      expect(parseFloat(el.style.minHeight)).toBeGreaterThanOrEqual(44);
    }
  });

  it('apaisado (landscape): columna a la derecha, botones centrados y <100% del panel', () => {
    render(<PhysicalPanel poweredOn onPowerToggle={vi.fn()} orientation="landscape" />);
    const panel = screen.getByTestId('physical-panel');
    expect(panel).toHaveAttribute('data-orientation', 'landscape');
    expect(panel.style.flexDirection).toBe('column');
    expect(panel.style.alignItems).toBe('center');

    const power = screen.getByRole('button', { name: 'Encender/Apagar' });
    expect(power.style.width).toBe(layout.physicalButtonWidthPct);
    expect(power.style.width).not.toBe('100%');
    expect(power.style.aspectRatio).toBe(layout.powerButtonAspectRatio);

    const charge = screen.getByRole('button', { name: /charge/i });
    expect(charge.style.width).toBe(layout.chargeButtonWidthPct);
    const aed = screen.getByRole('button', { name: /aed/i });
    expect(aed.style.width).toBe(layout.aedButtonWidthPct);

    // par −/+ centrado: contenedor ~68% del panel, cada botón flex dentro
    const minus = screen.getByRole('button', { name: /disminuir energía/i });
    expect(minus.parentElement?.style.width).toBe(layout.energyPairWidthPct);

    const dial = screen.getByTestId('nav-dial');
    expect(dial.style.width).toBe(layout.dialWidthPct);
    expect(dial.style.aspectRatio).toBe('1 / 1');
  });
});

describe('PhysicalPanel dial navigation (WS-3)', () => {
  afterEach(() => cleanup());

  it('emite onDialRotate al girar la rueda y con flechas', () => {
    const onDialRotate = vi.fn();
    render(
      <PhysicalPanel
        poweredOn
        onPowerToggle={vi.fn()}
        onDialRotate={onDialRotate}
      />,
    );

    const dial = screen.getByTestId('nav-dial');
    fireEvent.wheel(dial, { deltaY: 100 });
    fireEvent.wheel(dial, { deltaY: -100 });
    fireEvent.keyDown(dial, { key: 'ArrowUp' });
    fireEvent.keyDown(dial, { key: 'ArrowRight' });
    fireEvent.keyDown(dial, { key: 'ArrowDown' });
    fireEvent.keyDown(dial, { key: 'ArrowLeft' });

    expect(onDialRotate).toHaveBeenCalledTimes(6);
    expect(onDialRotate).toHaveBeenNthCalledWith(1, 1);
    expect(onDialRotate).toHaveBeenNthCalledWith(2, -1);
    expect(onDialRotate).toHaveBeenNthCalledWith(3, 1);
    expect(onDialRotate).toHaveBeenNthCalledWith(4, 1);
    expect(onDialRotate).toHaveBeenNthCalledWith(5, -1);
    expect(onDialRotate).toHaveBeenNthCalledWith(6, -1);
  });

  it('emite onDialPress al hacer click o pulsar Enter/Space', () => {
    const onDialPress = vi.fn();
    render(
      <PhysicalPanel
        poweredOn
        onPowerToggle={vi.fn()}
        onDialPress={onDialPress}
      />,
    );

    const dial = screen.getByTestId('nav-dial');
    fireEvent.click(dial);
    fireEvent.keyDown(dial, { key: 'Enter' });
    fireEvent.keyDown(dial, { key: ' ' });

    expect(onDialPress).toHaveBeenCalledTimes(3);
  });

  it('el dial es focusable y muestra foco visible', () => {
    render(<PhysicalPanel poweredOn onPowerToggle={vi.fn()} />);

    const dial = screen.getByTestId('nav-dial');
    expect(dial).toHaveAttribute('role', 'button');
    expect(dial.tabIndex).toBe(0);

    fireEvent.focus(dial);
    expect(dial.style.outline).toContain('solid');
    fireEvent.blur(dial);
    expect(dial.style.outlineStyle).toBe('none');
  });
});
