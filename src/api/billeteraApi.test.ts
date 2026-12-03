import { describe, expect, test } from 'vitest';
import {
  esIngreso,
  estadoMovimientoLabel,
  type EstadoMovimientoBilletera,
  type MovimientoBilletera,
  type TipoMovimientoBilletera,
} from './billeteraApi';

describe('si un movimiento de la billetera entra o sale', () => {
  test('entran la carga, el premio, el reintegro, la liquidación y el honorario', () => {
    const tipos: TipoMovimientoBilletera[] = [
      'CARGA',
      'PREMIO',
      'REINTEGRO',
      'LIQUIDACION',
      'HONORARIO',
    ];

    const entran = tipos.map(esIngreso);

    expect(entran).toEqual([true, true, true, true, true]);
  });

  test('salen la inscripción, la compra de números, la comisión, el retiro y el pago de servicios', () => {
    const tipos: TipoMovimientoBilletera[] = [
      'INSCRIPCION',
      'COMPRA_NUMERO',
      'COMISION',
      'RETIRO',
      'PAGO_SERVICIO',
    ];

    const entran = tipos.map(esIngreso);

    expect(entran).toEqual([false, false, false, false, false]);
  });
});

describe('el estado de un movimiento para mostrar (HU-607)', () => {
  const movimiento = (tipo: TipoMovimientoBilletera, estado: EstadoMovimientoBilletera) =>
    ({ tipo, estado }) as MovimientoBilletera;

  test.each([
    ['RETIRO', 'PENDIENTE', 'En proceso'],
    ['CARGA', 'PENDIENTE', 'Pendiente'],
    ['RETIRO', 'CONFIRMADO', 'Confirmado'],
  ] as const)('%s %s → %s', (tipo, estado, esperado) => {
    const texto = estadoMovimientoLabel(movimiento(tipo, estado));

    expect(texto).toBe(esperado);
  });
});
