import { describe, expect, it } from 'vitest';
import health from '../../public/health.json';

describe('scaffold smoke', () => {
  it('exposes valid static health contract for Mili', () => {
    expect(health.status).toBe('ok');
    expect(health.app).toBe('mili-mi-libretica');
    expect(health.version).toMatch(/^\d+\.\d+\.\d+$/);
  });
});
