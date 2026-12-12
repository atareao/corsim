import { useEffect, useState } from 'react';

/** Formatea segundos acumulados como `mm:ss`. */
export function formatElapsed(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

/**
 * Temporizador de reanimación: arranca en `00:00` al encender, avanza por
 * segundos mientras `poweredOn` y se reinicia al apagar/encender.
 * Devuelve el texto ya formateado en `mm:ss`.
 */
export function useResuscitationTimer(poweredOn: boolean): string {
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [wasPoweredOn, setWasPoweredOn] = useState(poweredOn);

  // Ajuste de estado al cambiar la prop (patrón recomendado por React):
  // cualquier transición de encendido reinicia la cuenta.
  if (poweredOn !== wasPoweredOn) {
    setWasPoweredOn(poweredOn);
    setElapsedSeconds(0);
  }

  useEffect(() => {
    if (!poweredOn) {
      return;
    }
    const intervalId = setInterval(() => {
      setElapsedSeconds((current) => current + 1);
    }, 1000);
    return () => {
      clearInterval(intervalId);
    };
  }, [poweredOn]);

  return formatElapsed(elapsedSeconds);
}
