import { describe, expect, test } from 'vitest';
import { MiDesignacion } from '../api/torneoApi';
import { periodo } from './designaciones';

// Solo las fechas cuentan para el período; con fechas sin hora se muestran el mismo día en cualquier zona.
const designacion = (fechaInicio: string | null, fechaFin: string | null) =>
  ({ fechaInicio, fechaFin }) as MiDesignacion;

describe('el período de una designación (HU-807)', () => {
  test('con inicio y fin, los dos separados por una raya', () => {
    const texto = periodo(designacion('2026-11-20', '2026-11-22'));

    expect(texto).toBe('20/11/2026 – 22/11/2026');
  });

  test('sin fin estimado, desde el inicio', () => {
    const texto = periodo(designacion('2026-11-20', null));

    expect(texto).toBe('Desde el 20/11/2026');
  });

  test('sin inicio, sin definir aunque tenga fin', () => {
    const texto = periodo(designacion(null, '2026-11-22'));

    expect(texto).toBe('Sin definir');
  });
});
