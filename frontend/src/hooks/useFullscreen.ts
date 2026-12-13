import { useCallback, useEffect, useState } from 'react';

export interface FullscreenDocumentLike {
  documentElement: {
    requestFullscreen?: () => Promise<void>;
  };
  fullscreenElement?: unknown;
  fullscreenEnabled?: boolean;
  exitFullscreen?: () => Promise<void>;
  addEventListener: (type: string, listener: () => void) => void;
  removeEventListener: (type: string, listener: () => void) => void;
}

export interface UseFullscreenOptions {
  /** Documento inyectable (tests). Por defecto `document`. */
  document?: FullscreenDocumentLike;
}

export interface UseFullscreenResult {
  isFullscreen: boolean;
  supported: boolean;
  toggle: () => Promise<void>;
}

function resolveDocument(injected?: FullscreenDocumentLike): FullscreenDocumentLike | undefined {
  if (injected) {
    return injected;
  }
  if (typeof document === 'undefined') {
    return undefined;
  }
  return document as unknown as FullscreenDocumentLike;
}

function isSupported(doc: FullscreenDocumentLike | undefined): boolean {
  if (!doc) {
    return false;
  }
  const canRequest = typeof doc.documentElement?.requestFullscreen === 'function';
  const canExit = typeof doc.exitFullscreen === 'function';
  const enabled = doc.fullscreenEnabled !== false;
  return canRequest && canExit && enabled;
}

/**
 * Controla la Fullscreen API sobre el documento.
 * Si no hay soporte, expone `supported=false` y `toggle` no hace nada.
 */
export function useFullscreen(options: UseFullscreenOptions = {}): UseFullscreenResult {
  const doc = resolveDocument(options.document);
  const supported = isSupported(doc);

  const [isFullscreen, setIsFullscreen] = useState<boolean>(
    () => Boolean(doc?.fullscreenElement),
  );

  useEffect(() => {
    if (!doc) {
      return;
    }
    const onChange = () => {
      setIsFullscreen(Boolean(doc.fullscreenElement));
    };
    doc.addEventListener('fullscreenchange', onChange);
    onChange();
    return () => {
      doc.removeEventListener('fullscreenchange', onChange);
    };
  }, [doc]);

  const toggle = useCallback(async (): Promise<void> => {
    if (!supported || !doc) {
      return;
    }
    try {
      if (doc.fullscreenElement) {
        await doc.exitFullscreen?.();
        return;
      }
      await doc.documentElement.requestFullscreen?.();
    } catch {
      // No-op: la Fullscreen API puede rechazar (p. ej. sin gesto del usuario
      // o en un iframe sin permiso). Nunca propagar el rechazo a los llamantes.
    }
  }, [doc, supported]);

  return { isFullscreen, supported, toggle };
}
