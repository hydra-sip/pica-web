import { describe, expect, it } from 'vitest';
import { ProblemDetail } from '../auth/types';
import { fechaHora } from './formato';
import { mensajeDeError } from './mensajesError';

const conProblema = (problema: ProblemDetail) =>
  Object.assign(new Error(), { problemDetail: problema });

describe('el 409 del sorteo de grupos antes de que salga la ronda (PICA-489)', () => {
  it('dice desde cuándo se sortean los grupos', () => {
    const disponibleEn = '2026-12-04T15:02:00Z';

    const mensaje = mensajeDeError(
      conProblema({ status: 409, codigo: 'SEMILLA_NO_DISPONIBLE', disponibleEn }),
      'No se pudo sortear el bracket.'
    );

    expect(mensaje).toBe(
      `Los grupos se sortean desde el ${fechaHora(disponibleEn)}: es cuando sale la ronda de drand, la de la fecha de cierre de la inscripción.`
    );
  });

  it('sin la fecha no promete que sea en unos segundos', () => {
    const mensaje = mensajeDeError(
      conProblema({ status: 409, codigo: 'SEMILLA_NO_DISPONIBLE' }),
      'No se pudo sortear el bracket.'
    );

    expect(mensaje).toMatch(/desde la fecha de cierre de la inscripción/);
    expect(mensaje).not.toMatch(/segundos/);
  });

  it('una pantalla puede pisar el texto', () => {
    const mensaje = mensajeDeError(
      conProblema({
        status: 409,
        codigo: 'SEMILLA_NO_DISPONIBLE',
        disponibleEn: '2026-12-04T15:02:00Z',
      }),
      'No se pudo sortear.',
      { SEMILLA_NO_DISPONIBLE: 'Esperá a la fecha de cierre.' }
    );

    expect(mensaje).toBe('Esperá a la fecha de cierre.');
  });
});
