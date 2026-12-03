import { describe, expect, test } from 'vitest';
import { BracketTorneo, LadoBracket, PartidoBracket } from './torneoApi';
import { tipoDeSorteo, torneoDesdeBracket } from './verificacionApi';

const lado = (inscripcionId: number, nombre: string): LadoBracket => ({
  inscripcionId,
  nombre,
  puntaje: null,
  penales: null,
  ganador: null,
});

const partido = (
  posicion: number,
  local: LadoBracket | null,
  visitante: LadoBracket | null
): PartidoBracket => ({
  id: posicion,
  ronda: 1,
  posicion,
  estado: 'PROGRAMADO',
  bye: local !== null && visitante === null,
  local,
  visitante,
  cancha: null,
  fechaProgramada: null,
  arbitro: null,
});

const bracket = (cambios: Partial<BracketTorneo> = {}): BracketTorneo => ({
  torneoId: 5,
  semilla: 'a'.repeat(64),
  listaHash: 'b'.repeat(64),
  version: 1,
  rondas: [
    {
      numero: 1,
      nombre: 'Semifinal',
      // vienen desordenadas a propósito
      partidos: [
        partido(2, lado(102, 'Los Pumas'), lado(104, 'La Banda')),
        partido(1, lado(101, 'Los Tigres'), null),
      ],
    },
    { numero: 2, nombre: 'Final', partidos: [partido(1, lado(101, 'Los Tigres'), null)] },
  ],
  ...cambios,
});

describe('el tipo de sorteo que viene en la URL del portal', () => {
  test.each([
    ['rifa', 'RIFA'],
    ['Grupos', 'GRUPOS'],
    [null, 'TORNEO'],
  ])('?tipo=%s → %s', (valor, esperado) => {
    const tipo = tipoDeSorteo(valor);

    expect(tipo).toBe(esperado);
  });
});

describe('lo que se verifica de un torneo, armado con su bracket', () => {
  test('los cruces de la primera ronda por posición, y los inscriptos sin el lado vacío de los BYE', () => {
    const datos = torneoDesdeBracket(bracket());

    expect(datos).toEqual({
      id: 5,
      semilla: 'a'.repeat(64),
      listaHash: 'b'.repeat(64),
      inscriptos: [
        { id: 101, nombre: 'Los Tigres' },
        { id: 102, nombre: 'Los Pumas' },
        { id: 104, nombre: 'La Banda' },
      ],
      resultadoOficial: {
        rondas: 2,
        cruces: [
          {
            posicion: 1,
            localId: 101,
            localNombre: 'Los Tigres',
            visitanteId: null,
            visitanteNombre: null,
            bye: true,
          },
          {
            posicion: 2,
            localId: 102,
            localNombre: 'Los Pumas',
            visitanteId: 104,
            visitanteNombre: 'La Banda',
            bye: false,
          },
        ],
      },
    });
  });

  test.each([
    ['sin semilla', bracket({ semilla: null })],
    ['sin rondas', bracket({ rondas: [] })],
    [
      'con un cruce de la primera ronda sin local',
      bracket({
        rondas: [{ numero: 1, nombre: 'Final', partidos: [partido(1, null, null)] }],
      }),
    ],
  ])('%s todavía no está sorteado', (_caso, b) => {
    const armar = () => torneoDesdeBracket(b);

    expect(armar).toThrow('Este torneo todavía no tiene el bracket sorteado.');
  });
});
