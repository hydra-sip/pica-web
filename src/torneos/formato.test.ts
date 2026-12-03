import { describe, expect, test } from 'vitest';
import {
  abreviarHash,
  formatFormatoTorneo,
  formatModalidad,
  formatTipoParticipante,
  participantes,
  pesosArs,
} from './formato';

describe('montos con la nomenclatura de pesos argentinos (HU-601)', () => {
  test('lleva el símbolo y ARS al final', () => {
    const texto = pesosArs(20000);

    // Intl separa el $ con un espacio duro (U+00A0)
    expect(texto).toBe('$\u00a020.000,00 ARS');
  });

  test('sin monto muestra un guion', () => {
    const texto = pesosArs(null);

    expect(texto).toBe('-');
  });
});

describe('los hashes abreviados', () => {
  test('quedan los primeros 12 y los últimos 8', () => {
    // printf '' | sha256sum
    const hash = 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855';

    const corto = abreviarHash(hash);

    expect(corto).toBe('e3b0c44298fc…7852b855');
  });
});

describe('quiénes se inscriben', () => {
  test.each([
    ['EQUIPO', 'equipos'],
    ['INDIVIDUAL', 'jugadores'],
    [null, 'participantes'],
  ] as const)('%s → %s', (tipo, esperado) => {
    const texto = participantes(tipo);

    expect(texto).toBe(esperado);
  });
});

describe('etiquetas del torneo', () => {
  test.each([
    ['ELIMINACION_DIRECTA', 'Eliminación Directa'],
    ['GRUPOS_Y_ELIMINACION', 'Fase de Grupos y Eliminación'],
    ['FASE_GRUPOS_ELIMINACION', 'Fase de Grupos y Eliminación'],
    // uno que no conoce se arma con el código
    ['DOBLE_ELIMINACION', 'Doble Eliminacion'],
  ])('formato %s → %s', (formato, esperado) => {
    const texto = formatFormatoTorneo(formato);

    expect(texto).toBe(esperado);
  });

  test.each([
    ['PRESENCIAL', 'Presencial'],
    ['VIRTUAL', 'Online'],
    ['OTRA', 'OTRA'],
  ])('modalidad %s → %s', (modalidad, esperado) => {
    const texto = formatModalidad(modalidad);

    expect(texto).toBe(esperado);
  });

  test.each([
    ['EQUIPO', 5, 'Equipos (5 jugadores)'],
    ['EQUIPO', null, 'Equipos'],
    ['INDIVIDUAL', 5, 'Individual'],
  ])('tipo %s con %s titulares → %s', (tipo, tamanio, esperado) => {
    const texto = formatTipoParticipante(tipo, tamanio);

    expect(texto).toBe(esperado);
  });
});
