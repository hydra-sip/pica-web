import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { TorneoDetalle } from '../torneos/types/torneo';
import { inscripcionAbierta } from './inscripcionAbierta';

// Solo cuentan el estado y el cierre; el resto del torneo no se usa.
const torneo = (estado: TorneoDetalle['estado'], cierreInscripcionEn: string | null) =>
  ({ estado, cierreInscripcionEn }) as TorneoDetalle;

describe('si la inscripción está abierta, según el reloj del navegador', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-03T15:00:00Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  test.each([
    ['abierta y antes del cierre', true, 'INSCRIPCION_ABIERTA', '2026-12-03T15:00:01Z'],
    ['abierta y sin fecha de cierre', true, 'INSCRIPCION_ABIERTA', null],
    ['abierta pero justo en el cierre', false, 'INSCRIPCION_ABIERTA', '2026-12-03T15:00:00Z'],
    ['abierta pero con el cierre vencido', false, 'INSCRIPCION_ABIERTA', '2026-12-03T14:59:59Z'],
    [
      'cerrada aunque el cierre no haya llegado',
      false,
      'INSCRIPCION_CERRADA',
      '2026-12-10T15:00:00Z',
    ],
  ] as const)('%s → %s', (_caso, esperado, estado, cierre) => {
    const abierta = inscripcionAbierta(torneo(estado, cierre));

    expect(abierta).toBe(esperado);
  });
});
