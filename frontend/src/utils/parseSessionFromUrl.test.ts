import { describe, expect, it } from 'vitest';

import { parseSessionFromUrl } from './parseSessionFromUrl';

describe('parseSessionFromUrl', () => {
  it('extrae el id de sesión de ?session=<id>', () => {
    expect(parseSessionFromUrl('?session=abc-123').sessionId).toBe('abc-123');
  });

  it('devuelve null si falta session', () => {
    expect(parseSessionFromUrl('?other=x').sessionId).toBeNull();
  });

  it('devuelve null si session viene vacío', () => {
    expect(parseSessionFromUrl('?session=').sessionId).toBeNull();
    expect(parseSessionFromUrl('?session=   ').sessionId).toBeNull();
  });

  it('devuelve null si no hay query string', () => {
    expect(parseSessionFromUrl('').sessionId).toBeNull();
  });
});
