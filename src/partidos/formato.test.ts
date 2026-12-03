import { describe, expect, test } from 'vitest';
import { VersionResultado } from '../api/partidoApi';
import { LadoBracket, PartidoBracket } from '../api/torneoApi';
import {
  cierrePorAusencia,
  ESTADO_OBJECION_UI,
  marcadorDeVersion,
  sinFechaParaJugar,
  tiempoHasta,
  tiempoRestante,
} from './formato';

const lado = (ganador: boolean | null = null): LadoBracket => ({
  inscripcionId: 1,
  nombre: 'Los Pumas',
  puntaje: null,
  penales: null,
  ganador,
});

const partido = (cambios: Partial<PartidoBracket>): PartidoBracket => ({
  id: 1,
  ronda: 1,
  posicion: 1,
  estado: 'PROGRAMADO',
  bye: false,
  local: lado(),
  visitante: lado(),
  cancha: null,
  fechaProgramada: null,
  arbitro: null,
  ...cambios,
});

describe('cómo se cerró un partido por ausencia (HU-309)', () => {
  test('walkover con un ganador: se presentó un solo lado', () => {
    const cierre = cierrePorAusencia(partido({ estado: 'WALKOVER', visitante: lado(true) }));

    expect(cierre).toBe('WALKOVER');
  });

  test('walkover sin ganador: no se presentó ninguno', () => {
    const cierre = cierrePorAusencia(partido({ estado: 'WALKOVER' }));

    expect(cierre).toBe('DESCALIFICADOS');
  });

  test('confirmado después de la ronda 1 con un solo lado: pase directo', () => {
    const cierre = cierrePorAusencia(partido({ estado: 'CONFIRMADO', ronda: 2, visitante: null }));

    expect(cierre).toBe('PASE_DIRECTO');
  });

  test.each([
    ['un BYE del sorteo en la ronda 1', { estado: 'CONFIRMADO', ronda: 1, visitante: null }],
    ['un partido jugado', { estado: 'CONFIRMADO', ronda: 2 }],
    [
      'un partido sin ningún lado',
      { estado: 'CONFIRMADO', ronda: 2, local: null, visitante: null },
    ],
    ['uno por jugar', { estado: 'PROGRAMADO', ronda: 2, visitante: null }],
  ] as const)('%s no es un cierre por ausencia', (_caso, cambios) => {
    const cierre = cierrePorAusencia(partido(cambios));

    expect(cierre).toBeNull();
  });
});

describe('partidos que hay que programar', () => {
  test('por jugar, con los dos lados y sin fecha', () => {
    const hayQueProgramar = sinFechaParaJugar(partido({}));

    expect(hayQueProgramar).toBe(true);
  });

  test.each([
    ['ya tiene fecha', { fechaProgramada: '2026-12-10T18:00:00Z' }],
    ['falta un lado', { visitante: null }],
    ['ya está en check-in', { estado: 'CHECK_IN' }],
  ] as const)('si %s, no', (_caso, cambios) => {
    const hayQueProgramar = sinFechaParaJugar(partido(cambios));

    expect(hayQueProgramar).toBe(false);
  });
});

describe('cuentas regresivas', () => {
  test.each([
    [705_000, '11 min 45 seg'],
    [59_999, '59 seg'],
    [-5_000, '0 seg'],
  ])('tiempo restante de %i ms → %s', (ms, esperado) => {
    const texto = tiempoRestante(ms);

    expect(texto).toBe(esperado);
  });

  test.each([
    [(2 * 24 + 3) * 3_600_000 + 59 * 60_000, '2 d 3 h'],
    [24 * 3_600_000, '1 d 0 h'],
    [80 * 60_000, '1 h 20 min'],
    [3_600_000 - 1_000, '59 min 59 seg'],
  ])('tiempo hasta, con %i ms → %s', (ms, esperado) => {
    const texto = tiempoHasta(ms);

    expect(texto).toBe(esperado);
  });
});

describe('el marcador de una versión del resultado', () => {
  const version = (cambios: Partial<VersionResultado>): VersionResultado => ({
    lado: 'LOCAL',
    equipo: 'Los Pumas',
    puntajeLocal: 2,
    puntajeVisitante: 0,
    penalesLocal: null,
    penalesVisitante: null,
    fecha: '2026-12-10T18:00:00Z',
    evidencias: null,
    ...cambios,
  });

  test('sin penales, local - visitante', () => {
    const marcador = marcadorDeVersion(version({}));

    expect(marcador).toBe('2 - 0');
  });

  test('con penales, entre paréntesis al lado de cada uno', () => {
    const marcador = marcadorDeVersion(
      version({ puntajeLocal: 1, puntajeVisitante: 1, penalesLocal: 4, penalesVisitante: 2 })
    );

    expect(marcador).toBe('1 (4) - 1 (2)');
  });
});

describe('el estado de una objeción', () => {
  test.each([
    ['CORREGIDO', 'Corregido'],
    ['CONFIRMADO', 'Confirmado'],
    [null, 'Pendiente'],
  ] as const)('con la decisión %s → %s', (decision, esperado) => {
    const texto = ESTADO_OBJECION_UI(decision);

    expect(texto).toBe(esperado);
  });
});
