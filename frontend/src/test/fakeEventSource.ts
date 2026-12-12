import type { EventSourceFactory, EventSourceLike } from '../hooks/useRoomStream';

type Listener = (event: MessageEvent<string>) => void;

/**
 * Fake mínimo de `EventSource` para tests (jsdom no lo implementa).
 * Registra instancias, permite emitir eventos con nombre llevando un
 * payload JSON (como hace el backend SSE) y simular open/error de transporte.
 */
export class FakeEventSource implements EventSourceLike {
  static instances: FakeEventSource[] = [];

  readonly url: string;
  closed = false;
  onopen: ((event: Event) => void) | null = null;
  onerror: ((event: Event) => void) | null = null;

  private readonly listeners = new Map<string, Listener[]>();

  constructor(url: string) {
    this.url = url;
    FakeEventSource.instances.push(this);
  }

  addEventListener(type: string, listener: Listener): void {
    const list = this.listeners.get(type) ?? [];
    list.push(listener);
    this.listeners.set(type, list);
  }

  close(): void {
    this.closed = true;
  }

  /** Emite un evento SSE con nombre; `payload` se serializa como `data:`. */
  emit(type: string, payload: unknown): void {
    const event = new MessageEvent(type, { data: JSON.stringify(payload) });
    for (const listener of this.listeners.get(type) ?? []) {
      listener(event);
    }
  }

  emitOpen(): void {
    this.onopen?.(new Event('open'));
  }

  emitTransportError(): void {
    this.onerror?.(new Event('error'));
  }
}

export const fakeEventSourceFactory: EventSourceFactory = (url) =>
  new FakeEventSource(url);

export function resetFakeEventSources(): void {
  FakeEventSource.instances = [];
}

export function lastFakeEventSource(): FakeEventSource {
  const source = FakeEventSource.instances[FakeEventSource.instances.length - 1];
  if (!source) {
    throw new Error('Se esperaba al menos una instancia de FakeEventSource');
  }
  return source;
}
