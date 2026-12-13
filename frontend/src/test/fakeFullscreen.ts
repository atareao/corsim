import { vi } from 'vitest';
import type { Mock } from 'vitest';

/** Fake inyectable del documento para la Fullscreen API (jsdom no la implementa). */
export interface FakeFullscreenDocument {
  documentElement: {
    requestFullscreen?: () => Promise<void>;
  };
  fullscreenElement: unknown;
  fullscreenEnabled: boolean;
  exitFullscreen?: () => Promise<void>;
  addEventListener: (type: string, listener: () => void) => void;
  removeEventListener: (type: string, listener: () => void) => void;
  requestFullscreen: Mock<() => Promise<void>>;
  exitFullscreenMock: Mock<() => Promise<void>>;
  emitFullscreenChange: () => void;
}

export interface MakeFakeFullscreenOptions {
  supported?: boolean;
  fullscreen?: boolean;
}

export function makeFakeFullscreenDocument(
  options: MakeFakeFullscreenOptions = {},
): FakeFullscreenDocument {
  const supported = options.supported ?? true;
  const listeners = new Set<() => void>();

  function emitFullscreenChange(): void {
    listeners.forEach((listener) => listener());
  }

  const requestFullscreen: Mock<() => Promise<void>> = vi.fn(async () => {
    doc.fullscreenElement = doc.documentElement;
    emitFullscreenChange();
  });
  const exitFullscreenMock: Mock<() => Promise<void>> = vi.fn(async () => {
    doc.fullscreenElement = undefined;
    emitFullscreenChange();
  });

  const doc: FakeFullscreenDocument = {
    documentElement: supported ? { requestFullscreen } : {},
    fullscreenElement: undefined,
    fullscreenEnabled: supported,
    exitFullscreen: supported ? exitFullscreenMock : undefined,
    addEventListener: (type, listener) => {
      if (type === 'fullscreenchange') {
        listeners.add(listener);
      }
    },
    removeEventListener: (type, listener) => {
      if (type === 'fullscreenchange') {
        listeners.delete(listener);
      }
    },
    requestFullscreen,
    exitFullscreenMock,
    emitFullscreenChange,
  };

  if (options.fullscreen) {
    doc.fullscreenElement = doc.documentElement;
  }

  return doc;
}
