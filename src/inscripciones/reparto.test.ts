import { describe, expect, it } from 'vitest';
import {
  centesimosDe,
  leerReparto,
  mismoReparto,
  partesIguales,
  textoPct,
  textosDe,
} from './reparto';

const pcts = (ids: number[], capitanId: number) =>
  partesIguales(ids, capitanId).map((r) => [r.usuarioId, r.pct]);

describe('reparto del premio en partes iguales (CR-05)', () => {
  it('con dos, mitad y mitad', () => {
    expect(pcts([2, 7], 2)).toEqual([
      [2, 50],
      [7, 50],
    ]);
  });

  it('con tres, el 0,01 que sobra va al capitán aunque no sea el primero', () => {
    expect(pcts([5, 9, 3], 9)).toEqual([
      [5, 33.33],
      [9, 33.34],
      [3, 33.33],
    ]);
  });

  it('con cinco, 20 cada uno', () => {
    expect(pcts([1, 2, 3, 4, 5], 1).map(([, pct]) => pct)).toEqual([20, 20, 20, 20, 20]);
  });

  it('con siete, 14,28 cada uno y 14,32 el capitán', () => {
    expect(pcts([1, 2, 3, 4, 5, 6, 7], 4).map(([, pct]) => pct)).toEqual([
      14.28, 14.28, 14.28, 14.32, 14.28, 14.28, 14.28,
    ]);
  });
});

describe('lo que se escribe en el campo de %', () => {
  it('acepta coma o punto y hasta dos decimales', () => {
    expect(centesimosDe('40')).toBe(4000);
    expect(centesimosDe('33,34')).toBe(3334);
    expect(centesimosDe('12.5')).toBe(1250);
    expect(centesimosDe(' 0 ')).toBe(0);
  });

  it('rechaza lo vacío, lo que no es número, más de dos decimales y lo que pasa de 100', () => {
    expect(centesimosDe('')).toBeNull();
    expect(centesimosDe('abc')).toBeNull();
    expect(centesimosDe('10,123')).toBeNull();
    expect(centesimosDe('100,01')).toBeNull();
    expect(centesimosDe('-1')).toBeNull();
  });
});

describe('los % para mostrar en los campos', () => {
  it('van con coma, sin ceros de más ni separador de miles', () => {
    const textos = [textoPct(33.34), textoPct(40), textoPct(12.5)];

    expect(textos).toEqual(['33,34', '40', '12,5']);
  });

  it('se arman por usuario', () => {
    const reparto = [
      { usuarioId: 2, pct: 66.66 },
      { usuarioId: 7, pct: 33.34 },
    ];

    const textos = textosDe(reparto);

    expect(textos).toEqual({ 2: '66,66', 7: '33,34' });
  });
});

describe('cómo quedan los campos del reparto', () => {
  it('campos válidos que suman 100 se pueden guardar', () => {
    const escrito = leerReparto([2, 7], { 2: '66,66', 7: '33.34' });

    expect(escrito).toEqual({
      reparto: [
        { usuarioId: 2, pct: 66.66 },
        { usuarioId: 7, pct: 33.34 },
      ],
      total: 10000,
      camposValidos: true,
      valido: true,
    });
  });

  it('un campo vacío cuenta 0 y no se puede guardar', () => {
    const escrito = leerReparto([2, 7], { 2: '50' });

    expect(escrito).toEqual({
      reparto: [
        { usuarioId: 2, pct: 50 },
        { usuarioId: 7, pct: 0 },
      ],
      total: 5000,
      camposValidos: false,
      valido: false,
    });
  });

  it('campos válidos que no llegan a 100 no se pueden guardar', () => {
    const escrito = leerReparto([2, 7], { 2: '50', 7: '49,99' });

    expect(escrito).toMatchObject({ total: 9999, camposValidos: true, valido: false });
  });
});

describe('si dos repartos son el mismo', () => {
  it('le dan lo mismo a cada uno aunque vengan en otro orden', () => {
    const a = [
      { usuarioId: 2, pct: 33.33 },
      { usuarioId: 7, pct: 66.67 },
    ];
    const b = [
      { usuarioId: 7, pct: 66.67 },
      // como puede llegar de una cuenta en coma flotante
      { usuarioId: 2, pct: 33.330000000000005 },
    ];

    const mismo = mismoReparto(a, b);

    expect(mismo).toBe(true);
  });

  it.each([
    ['otro % a alguien', [{ usuarioId: 2, pct: 50 }], [{ usuarioId: 2, pct: 50.01 }]],
    ['otra cantidad', [{ usuarioId: 2, pct: 100 }], []],
    ['sin uno de los dos', [{ usuarioId: 2, pct: 100 }], null],
  ])('con %s, no', (_caso, a, b) => {
    const mismo = mismoReparto(a, b);

    expect(mismo).toBe(false);
  });
});
