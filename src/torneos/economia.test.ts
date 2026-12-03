import { describe, expect, test } from 'vitest';
import { EconomiaTorneo, GastoDetalle } from '../api/torneoApi';
import {
  aPayloadEconomia,
  calcular,
  desdeEconomia,
  faltantesDe,
  FormEconomia,
  sumaPremios,
  validarEconomia,
} from './economia';

const economia = (cambios: Partial<EconomiaTorneo> = {}): EconomiaTorneo => ({
  valorInscripcion: null,
  moneda: 'ARS',
  pctGastosAdministrativos: 10,
  gastosAdministrativos: null,
  totalAPagar: null,
  premios: [],
  ...cambios,
});

const gasto = (monto: number): GastoDetalle => ({
  gastoId: 1,
  descripcion: 'Árbitro',
  monto,
  tipo: 'OTRO',
  estadoPago: 'PENDIENTE',
  beneficiario: null,
  abonadoEn: null,
  comprobante: null,
});

const form = (valorInscripcion: string, premios: string[]): FormEconomia => ({
  valorInscripcion,
  premios,
});

describe('el paso 3 desde lo guardado', () => {
  test('sin parte económica arranca sin valor y con 60/25/15 como el wireframe', () => {
    const sinNada = desdeEconomia(null);
    const sinPremios = desdeEconomia(economia({ valorInscripcion: 5000 }));

    expect(sinNada).toEqual({ valorInscripcion: '', premios: ['60', '25', '15'] });
    expect(sinPremios).toEqual({ valorInscripcion: '5000', premios: ['60', '25', '15'] });
  });

  test('con premios guardados los muestra en el orden en que vienen', () => {
    const guardada = economia({
      valorInscripcion: 2500.5,
      premios: [
        { puesto: 1, pct: 70 },
        { puesto: 2, pct: 30 },
      ],
    });

    const f = desdeEconomia(guardada);

    expect(f).toEqual({ valorInscripcion: '2500.5', premios: ['70', '30'] });
  });
});

describe('la suma de los premios', () => {
  test('va con dos decimales: 33,33 + 33,33 + 33,34 da 100 justo', () => {
    const suma = sumaPremios(form('1000', ['33.33', '33.33', '33.34']));

    expect(suma).toBe(100);
  });

  test('lo vacío y lo que no es número no suma', () => {
    const suma = sumaPremios(form('1000', ['', 'abc', '10']));

    expect(suma).toBe(10);
  });
});

describe('lo que se manda en PUT /economia', () => {
  test('el valor y los premios van como números, en orden de puesto', () => {
    const payload = aPayloadEconomia(form('2500.50', ['60', '25.5', '14.5']));

    expect(payload).toEqual({ valorInscripcion: 2500.5, premios: [60, 25.5, 14.5] });
  });
});

describe('validación del paso 3', () => {
  test('un valor y premios que suman 100 no marcan nada, ni al publicar', () => {
    const errores = validarEconomia(form('5000', ['60', '25', '15']), 16, true);

    expect(errores).toEqual({});
  });

  test.each([
    ['', 'Es obligatorio.'],
    ['0', 'Tiene que ser mayor a $ 0.'],
  ])('valor "%s" → %s', (valor, esperado) => {
    const errores = validarEconomia(form(valor, ['100']), 16, false);

    expect(errores).toEqual({ valorInscripcion: esperado });
  });

  test.each([['-1'], ['100.01']])('un puesto con "%s" no es un porcentaje válido', (pct) => {
    const errores = validarEconomia(form('5000', ['60', pct]), 16, false);

    expect(errores).toEqual({ premios: 'Cada puesto lleva un % entre 0 y 100.' });
  });

  test('los premios no pueden pasar de 100', () => {
    const errores = validarEconomia(form('5000', ['60', '50']), 16, false);

    expect(errores).toEqual({ premios: 'Los premios suman 110 %: no pueden pasar de 100.' });
  });

  test('no puede haber más puestos con premio que el cupo', () => {
    const errores = validarEconomia(form('5000', ['50', '30', '20']), 2, false);

    expect(errores).toEqual({ premios: 'Hay 3 puestos con premio y el cupo es de 2.' });
  });

  test('sin cupo todavía no compara los puestos contra él', () => {
    const errores = validarEconomia(form('5000', ['50', '30', '20']), null, false);

    expect(errores).toEqual({});
  });

  test('que sumen 100 lo exige recién la publicación', () => {
    const borrador = validarEconomia(form('5000', ['60', '30']), 16, false);
    const alPublicar = validarEconomia(form('5000', ['60', '30']), 16, true);

    expect(borrador).toEqual({});
    expect(alPublicar).toEqual({
      premios: 'Los premios suman 90 %: para publicar tienen que sumar 100.',
    });
  });
});

describe('las cuentas mientras se edita', () => {
  test('con el cupo completo: recaudación, pozo neto por puesto y lo que paga cada uno', () => {
    const f = form('1000', ['60', '25', '15']);

    const cuentas = calcular(f, 16, [gasto(3000), gasto(1000)], 10, 4);

    // 16 × 1000 = 16000; menos 4000 de gastos = 12000 de pozo neto
    expect(cuentas).toEqual({
      recaudacion: 16000,
      gastos: 4000,
      pozoNeto: 12000,
      pozoNetoMinimo: 0,
      porPuesto: [7200, 3000, 1800],
      gastosAdministrativos: 100,
      totalAPagar: 1100,
    });
  });

  test('con el cupo mínimo el pozo puede quedar negativo', () => {
    const cuentas = calcular(form('1000', ['100']), 16, [gasto(4500)], 10, 4);

    expect(cuentas.pozoNetoMinimo).toBe(-500);
  });

  test('los gastos se suman con dos decimales', () => {
    const cuentas = calcular(form('1000', ['100']), 16, [gasto(0.1), gasto(0.2)], 10);

    expect(cuentas.gastos).toBe(0.3);
  });

  test('los gastos administrativos se redondean a dos decimales', () => {
    const cuentas = calcular(form('999', ['100']), 16, [], 3.33);

    // 999 × 3,33 % = 33,2667
    expect(cuentas.gastosAdministrativos).toBe(33.27);
    expect(cuentas.totalAPagar).toBe(1032.27);
  });

  test('sin valor no hay cuentas, solo la suma de los gastos', () => {
    const cuentas = calcular(form('', ['60', '40']), 16, [gasto(500)], 10, 4);

    expect(cuentas).toEqual({
      recaudacion: null,
      gastos: 500,
      pozoNeto: null,
      pozoNetoMinimo: null,
      porPuesto: [null, null],
      gastosAdministrativos: null,
      totalAPagar: null,
    });
  });

  test('sin cupo no hay recaudación ni montos por puesto, pero sí lo que paga cada uno', () => {
    const cuentas = calcular(form('1000', ['100']), null, [], 10);

    expect(cuentas).toMatchObject({
      recaudacion: null,
      pozoNeto: null,
      porPuesto: [null],
      totalAPagar: 1100,
    });
  });

  test('un puesto sin porcentaje no tiene monto', () => {
    const cuentas = calcular(form('1000', ['60', '']), 10, [], 10);

    expect(cuentas.porPuesto).toEqual([6000, null]);
  });
});

describe('los faltantes del 409 TORNEO_INCOMPLETO', () => {
  test('devuelve los que conoce, en el orden del back, y descarta los demás', () => {
    const err = {
      problemDetail: {
        status: 409,
        codigo: 'TORNEO_INCOMPLETO',
        faltantes: ['ECONOMIA', 'ALGO_NUEVO', 'CUPOS'],
      },
    };

    const faltantes = faltantesDe(err);

    expect(faltantes).toEqual(['ECONOMIA', 'CUPOS']);
  });

  test.each([
    [
      'con otro código',
      { problemDetail: { status: 409, codigo: 'CUPO_COMPLETO', faltantes: ['CUPOS'] } },
    ],
    ['sin la lista de faltantes', { problemDetail: { status: 409, codigo: 'TORNEO_INCOMPLETO' } }],
    ['con un error sin ProblemDetail', new Error('se cortó')],
    ['sin error', null],
  ])('%s no hay faltantes', (_caso, err) => {
    const faltantes = faltantesDe(err);

    expect(faltantes).toEqual([]);
  });
});
