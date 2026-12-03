import { describe, expect, test } from 'vitest';
import {
  calcularSha256,
  LineaEntrada,
  recalcularSorteoBracket,
  recalcularSorteoRifa,
} from './recalcularSorteo';

// Los hashes y los órdenes esperados salen de `printf '...' | sha256sum` y de hashlib de Python, no de este código.

describe('SHA-256 en el navegador', () => {
  test.each([
    ['abc', 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'],
    ['', 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855'],
    ['ñandú', '43dbd6bf7148e6e6584eee6d8b61ab8e5dd76374c4587cdabd50a3274e11f9d3'],
  ])('"%s" → %s (en hexadecimal y en UTF-8)', async (texto, esperado) => {
    const hash = await calcularSha256(texto);

    expect(hash).toBe(esperado);
  });
});

describe('el bracket de eliminación directa, igual que SorteoBracket.java', () => {
  const SEMILLA = 'a'.repeat(64);
  const inscriptos = (cantidad: number) =>
    Array.from({ length: cantidad }, (_, i) => ({ id: 101 + i, nombre: `Equipo ${101 + i}` }));
  const cruces = (r: Awaited<ReturnType<typeof recalcularSorteoBracket>>) =>
    r.cruces.map((c) => [c.posicion, c.localId, c.visitanteId]);

  test('ordena por SHA-256(semilla:id) de menor a mayor', async () => {
    const resultado = await recalcularSorteoBracket(SEMILLA, inscriptos(11));

    expect(resultado.orden.map((o) => o.id)).toEqual([
      103, 101, 104, 108, 105, 106, 110, 109, 102, 111, 107,
    ]);
    expect(resultado.orden[0]).toEqual({
      id: 103,
      nombre: 'Equipo 103',
      hash: '15dca684583880c42ca58ade2b38e61e855f698753541c72bd07ef42526bea93',
      posicionOrden: 1,
    });
  });

  test('con 11 son 4 rondas y 8 partidos, con 5 BYE primero en las posiciones impares', async () => {
    const resultado = await recalcularSorteoBracket(SEMILLA, inscriptos(11));

    expect(resultado).toMatchObject({
      inscriptosCount: 11,
      rondas: 4,
      partidosPrimeraRonda: 8,
      byes: 5,
      posicionesConBye: [1, 3, 5, 7, 2],
    });
  });

  test('los BYE son los primeros del sorteo y el resto se cruza de a dos en orden', async () => {
    const resultado = await recalcularSorteoBracket(SEMILLA, inscriptos(11));

    expect(cruces(resultado)).toEqual([
      [1, 103, null],
      [2, 105, null],
      [3, 101, null],
      [4, 106, 110],
      [5, 104, null],
      [6, 109, 102],
      [7, 108, null],
      [8, 111, 107],
    ]);
  });

  test('el cuadro no depende del orden en que vienen los inscriptos', async () => {
    const resultado = await recalcularSorteoBracket(SEMILLA, inscriptos(11).reverse());

    expect(cruces(resultado)).toEqual([
      [1, 103, null],
      [2, 105, null],
      [3, 101, null],
      [4, 106, 110],
      [5, 104, null],
      [6, 109, 102],
      [7, 108, null],
      [8, 111, 107],
    ]);
  });

  test('con 8 no hay BYE y son 3 rondas', async () => {
    const resultado = await recalcularSorteoBracket(SEMILLA, inscriptos(8));

    expect(resultado.rondas).toBe(3);
    expect(resultado.posicionesConBye).toEqual([]);
    expect(cruces(resultado)).toEqual([
      [1, 103, 101],
      [2, 104, 108],
      [3, 105, 106],
      [4, 102, 107],
    ]);
  });

  test('con 3, el único BYE va a la posición 1', async () => {
    const resultado = await recalcularSorteoBracket(SEMILLA, inscriptos(3));

    expect(resultado.rondas).toBe(2);
    expect(cruces(resultado)).toEqual([
      [1, 103, null],
      [2, 101, 102],
    ]);
  });

  test('con 2 es directamente la final', async () => {
    const resultado = await recalcularSorteoBracket(SEMILLA, inscriptos(2));

    expect(resultado.rondas).toBe(1);
    expect(resultado.cruces).toEqual([
      {
        posicion: 1,
        localId: 101,
        localNombre: 'Equipo 101',
        visitanteId: 102,
        visitanteNombre: 'Equipo 102',
        bye: false,
      },
    ]);
  });

  test('con uno solo no se sortea', async () => {
    const sorteo = recalcularSorteoBracket(SEMILLA, inscriptos(1));

    await expect(sorteo).rejects.toThrow('Hacen falta al menos dos inscripciones para sortear');
  });
});

describe('el sorteo de una rifa, igual que SelloRifa.java y SorteoRifa.java', () => {
  const SEMILLA = '9b41c0f2a7d35e8814b6c9a0e2f17d3c5b8a6e4d2c1f0e9d8b7a6c5d4e3f2a1b';
  const VENDIDOS = [3, 7, 12, 25, 40, 58, 77, 91];
  // el orden por SHA-256(semilla:número): 77, 91, 3, 40, 7, 25, 12, 58
  const lista = (compradorDe: (n: number) => string | null = () => null): LineaEntrada[] =>
    VENDIDOS.map((numero) => ({
      numero,
      ticketCodigo: `T-${numero}`,
      comprador: compradorDe(numero),
    }));
  const premios = (cantidad: number) =>
    Array.from({ length: cantidad }, (_, i) => ({ puesto: i + 1, descripcion: null, pct: 10 }));
  const FECHA = '2026-12-10T18:00:00Z';

  test('el hash de la lista va por número, «numero;ticket» por línea y sin salto al final', async () => {
    const desordenada = [
      { numero: 12, ticketCodigo: 'T-12' },
      { numero: 3, ticketCodigo: 'T-3' },
      { numero: 7, ticketCodigo: 'T-7' },
    ];

    const resultado = await recalcularSorteoRifa(SEMILLA, desordenada, FECHA, premios(1));

    // printf '3;T-3\n7;T-7\n12;T-12' | sha256sum
    expect(resultado.listaHashCalculado).toBe(
      '4fb897d0ad9664eb4b4c1c2f31a96e2279b86085bbadc7ff5249107b5c9a68c3'
    );
  });

  test('en la versión 2 cada línea suma el comprador, vacío si no lo tiene', async () => {
    const conCompradores = [
      { numero: 3, ticketCodigo: 'T-3', comprador: 'ana' },
      { numero: 7, ticketCodigo: 'T-7', comprador: 'beto' },
      { numero: 12, ticketCodigo: 'T-12', comprador: null },
    ];

    const resultado = await recalcularSorteoRifa(SEMILLA, conCompradores, FECHA, premios(1), 2);

    // printf '3;T-3;ana\n7;T-7;beto\n12;T-12;' | sha256sum
    expect(resultado.listaHashCalculado).toBe(
      'a185c2eda9f0121b26cf5a6015899035ba810baf319faa4f3b78076852dc15e0'
    );
  });

  test('el compromiso es el SHA-256 del hash de la lista y la fecha del sorteo', async () => {
    const tres = [
      { numero: 3, ticketCodigo: 'T-3' },
      { numero: 7, ticketCodigo: 'T-7' },
      { numero: 12, ticketCodigo: 'T-12' },
    ];

    const resultado = await recalcularSorteoRifa(SEMILLA, tres, FECHA, premios(1));

    // printf '4fb897…68c3:2026-12-10T18:00:00Z' | sha256sum
    expect(resultado.compromisoCalculado).toBe(
      'fe3e362ac03d9c067c7963f8ceb94cba949d4f6b3ff3fa92e4ca39c1c65a0167'
    );
  });

  test('los ganadores son los primeros del orden por SHA-256(semilla:número)', async () => {
    const resultado = await recalcularSorteoRifa(SEMILLA, lista(), FECHA, premios(3));

    expect(resultado.orden.map((o) => o.numero)).toEqual([77, 91, 3, 40, 7, 25, 12, 58]);
    expect(resultado.ganadores.map((g) => g.numeroGanador)).toEqual([77, 91, 3]);
    expect(resultado.ganadores[0].hashGanador).toBe(
      '276dd6179b35fd8a068fbb0c7311b2406dbc0541700cd0427ee95199ec086467'
    );
  });

  test('en la versión 1 el mismo comprador puede ganar dos veces y no se muestra', async () => {
    const compradorDe = (n: number) => (n === 77 || n === 91 ? 'C1' : 'C2');

    const resultado = await recalcularSorteoRifa(SEMILLA, lista(compradorDe), FECHA, premios(3));

    expect(resultado.ganadores.map((g) => [g.numeroGanador, g.comprador])).toEqual([
      [77, null],
      [91, null],
      [3, null],
    ]);
  });

  test('en la versión 2 se saltea al comprador que ya ganó (CR-06)', async () => {
    const compradorDe = (n: number) => (n === 77 || n === 91 ? 'C1' : n === 3 ? 'C2' : 'C3');

    const resultado = await recalcularSorteoRifa(SEMILLA, lista(compradorDe), FECHA, premios(3), 2);

    expect(resultado.ganadores.map((g) => [g.numeroGanador, g.comprador])).toEqual([
      [77, 'C1'],
      [3, 'C2'],
      [40, 'C3'],
    ]);
    expect(resultado.orden.filter((o) => o.salteado).map((o) => o.numero)).toEqual([91]);
  });

  test('en la versión 2, con más premios que compradores, los que sobran quedan sin ganador', async () => {
    const compradorDe = (n: number) => (n < 40 ? 'C1' : 'C2');

    const resultado = await recalcularSorteoRifa(SEMILLA, lista(compradorDe), FECHA, premios(5), 2);

    expect(resultado.ganadores.map((g) => g.numeroGanador)).toEqual([77, 3, null, null, null]);
  });

  test('con más premios que vendidos, los que sobran quedan sin ganador', async () => {
    const dos = [
      { numero: 7, ticketCodigo: 'T-7' },
      { numero: 3, ticketCodigo: 'T-3' },
    ];

    const resultado = await recalcularSorteoRifa(SEMILLA, dos, FECHA, premios(3));

    expect(resultado.ganadores.map((g) => [g.puesto, g.numeroGanador, g.hashGanador])).toEqual([
      [1, 3, '3dc01204b380ebfb151502e2b940d5e7dd6532982f21a5c0a871fdad543ff1ab'],
      [2, 7, '7996ad9e9348e15bddad92f272d14600cbc826b502b17309363478cf49a95554'],
      [3, null, null],
    ]);
  });

  test('los premios van por puesto y, sin descripción, se llaman «Premio n»', async () => {
    const desordenados = [
      { puesto: 2, pct: 30 },
      { puesto: 1, pct: 70, descripcion: 'Moto' },
    ];

    const resultado = await recalcularSorteoRifa(SEMILLA, lista(), FECHA, desordenados);

    expect(
      resultado.ganadores.map((g) => [g.puesto, g.descripcion, g.pct, g.numeroGanador])
    ).toEqual([
      [1, 'Moto', 70, 77],
      [2, 'Premio 2', 30, 91],
    ]);
  });
});
