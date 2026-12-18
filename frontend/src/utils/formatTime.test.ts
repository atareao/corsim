import { describe, expect, it } from 'vitest';

import { formatEventTime } from './formatTime';

describe('formatEventTime', () => {
  it('formatea ISO a HH:MM:SS en es-ES (24h)', () => {
    // Use a fixed UTC time; toLocaleTimeString with es-ES and hour12 false gives local HH:MM:SS.
    // We assert the format shape and that it uses the same logic as the app.
    const iso = '2026-12-12T10:05:09Z';
    const expected = new Date(iso).toLocaleTimeString('es-ES', {
      hour12: false,
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    expect(formatEventTime(iso)).toBe(expected);
    expect(formatEventTime(iso)).toMatch(/^\d{2}:\d{2}:\d{2}$/);
  });
});
