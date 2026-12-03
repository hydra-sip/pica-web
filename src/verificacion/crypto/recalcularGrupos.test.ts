import { describe, expect, test } from 'vitest';
import { compromisoCoincide, letraDeGrupo, recalcularSorteoGrupos } from './recalcularGrupos';

// Los órdenes esperados salen de hashlib de Python: SHA-256('a3f1:<id>') de menor a mayor.
const SEMILLA = 'a3f1';
const ids = (cantidad: number) => Array.from({ length: cantidad }, (_, i) => 101 + i);

describe('el sorteo de los grupos, igual que SorteoGrupos.java', () => {
  test('reparte en serpentina con el orden de la llave: A B C D D C B A', async () => {
    // orden: 106, 105, 102, 108, 103, 107, 104, 101

    const { grupos } = await recalcularSorteoGrupos(SEMILLA, ids(8), 4);

    expect(grupos).toEqual([
      [106, 101],
      [105, 104],
      [102, 107],
      [108, 103],
    ]);
  });

  test('cada inscripción lleva la letra de su grupo, en el orden del sorteo', async () => {
    const { orden } = await recalcularSorteoGrupos(SEMILLA, ids(8), 4);

    expect(orden.map((o) => [o.id, o.letra])).toEqual([
      [106, 'A'],
      [105, 'B'],
      [102, 'C'],
      [108, 'D'],
      [103, 'D'],
      [107, 'C'],
      [104, 'B'],
      [101, 'A'],
    ]);
  });

  test('sin el cupo lleno la vuelta incompleta es la de los últimos grupos', async () => {
    // orden: 114, 110, 106, 105, 111, 102, 109, 112, 108, 103, 107, 113, 104, 101

    const { grupos } = await recalcularSorteoGrupos(SEMILLA, ids(14), 4);

    expect(grupos).toEqual([
      [114, 112, 108],
      [110, 109, 103],
      [106, 102, 107, 101],
      [105, 111, 113, 104],
    ]);
  });

  test('el orden en que vienen las inscripciones no importa', async () => {
    const { grupos } = await recalcularSorteoGrupos(SEMILLA, ids(8).reverse(), 4);

    expect(grupos).toEqual([
      [106, 101],
      [105, 104],
      [102, 107],
      [108, 103],
    ]);
  });

  test('hace falta al menos un grupo', async () => {
    const sorteo = recalcularSorteoGrupos(SEMILLA, ids(8), 0);

    await expect(sorteo).rejects.toThrow('Hace falta al menos un grupo');
  });

  test('las letras van de la A en adelante', () => {
    const primera = letraDeGrupo(0);
    const octava = letraDeGrupo(7);

    expect(primera).toBe('A');
    expect(octava).toBe('H');
  });
});

describe('el compromiso publicado al cerrar la inscripción', () => {
  // printf 'abc:42' | sha256sum
  const COMPROMISO = '77fed3f4d816b7f45026b803d1110fd9e8495ff5884d55c08c605d1b68057163';

  test('coincide con el SHA-256 de la lista y la ronda', async () => {
    const coincide = await compromisoCoincide('abc', 42, COMPROMISO);

    expect(coincide).toBe(true);
  });

  test('con otra ronda no coincide', async () => {
    const coincide = await compromisoCoincide('abc', 43, COMPROMISO);

    expect(coincide).toBe(false);
  });
});
