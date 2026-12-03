import { describe, expect, test } from 'vitest';
import { decisionDeEstado } from './reclamosUi';

describe('la decisión que corresponde al estado de un reclamo (HU-706)', () => {
  test.each([
    ['ACEPTADO', 'FRAUDE_CONFIRMADO'],
    ['RECHAZADO', 'SIN_FRAUDE'],
    ['PENDIENTE', null],
  ] as const)('%s → %s', (estado, esperado) => {
    const decision = decisionDeEstado(estado);

    expect(decision).toBe(esperado);
  });
});
