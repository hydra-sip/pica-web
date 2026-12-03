import { afterEach, describe, expect, it, vi } from 'vitest';
import { ProblemDetail } from '../auth/types';
import { fechaHora } from './formato';
import {
  codigoDeError,
  erroresDelFormulario,
  erroresPorCampo,
  mensajeDeError,
  mensajesDelBackPorCampo,
} from './mensajesError';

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

describe('el mensaje de un error según su código', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('el código sale del ProblemDetail; sin él no hay código', () => {
    const conCodigo = codigoDeError(conProblema({ status: 403, codigo: 'SIN_PERMISO' }));
    const sinCodigo = codigoDeError(new Error('otro'));

    expect(conCodigo).toBe('SIN_PERMISO');
    expect(sinCodigo).toBeUndefined();
  });

  it.each([
    [60, 'Demasiados intentos fallidos. Probá de nuevo en 1 minuto.'],
    [61, 'Demasiados intentos fallidos. Probá de nuevo en 2 minutos.'],
  ])('el 429 del login con %i s por esperar → %s', (reintentarEnSegundos, esperado) => {
    const err = conProblema({ status: 429, codigo: 'DEMASIADOS_INTENTOS', reintentarEnSegundos });

    const mensaje = mensajeDeError(err, 'No se pudo ingresar.');

    expect(mensaje).toBe(esperado);
  });

  it('el saldo insuficiente dice cuánto falta (HU-603)', () => {
    const err = conProblema({ status: 409, codigo: 'SALDO_INSUFICIENTE', faltante: 1500 });

    const mensaje = mensajeDeError(err, 'No se pudo pagar.');

    // Intl separa el $ con un espacio duro (U+00A0)
    expect(mensaje).toBe(
      'Tu saldo no alcanza: te faltan $ 1.500,00. No se cobró nada: cargá saldo y volvé a intentar.'
    );
  });

  it.each([
    [new Date(2026, 11, 4, 14, 59), 'Todavía no abrió el check-in: abre el 04/12/2026 15:00.'],
    [new Date(2026, 11, 4, 15, 31), 'El check-in cerró el 04/12/2026 15:30.'],
  ])('el check-in fuera de la ventana, a las %s → %s', (ahora, esperado) => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(ahora);
    // sin zona: el back las manda en UTC, acá van en hora local para que el texto no dependa del CI
    const err = conProblema({
      status: 409,
      codigo: 'CHECKIN_FUERA_DE_VENTANA',
      abreEn: '2026-12-04T15:00:00',
      cierraEn: '2026-12-04T15:30:00',
    });

    const mensaje = mensajeDeError(err, 'No se pudo hacer el check-in.');

    expect(mensaje).toBe(esperado);
  });

  it('un código conocido usa su texto y una pantalla lo puede pisar', () => {
    const err = conProblema({ status: 409, codigo: 'EMAIL_DUPLICADO' });

    const general = mensajeDeError(err, 'No se pudo guardar.');
    const propio = mensajeDeError(err, 'No se pudo guardar.', {
      EMAIL_DUPLICADO: 'Usá otro email.',
    });

    expect(general).toBe('Ese email ya está en uso.');
    expect(propio).toBe('Usá otro email.');
  });

  it('si el back no responde, lo dice', () => {
    const mensaje = mensajeDeError(new TypeError('Failed to fetch'), 'No se pudo guardar.');

    expect(mensaje).toBe(
      'No pudimos conectar con el servidor. Revisá tu conexión y probá de nuevo.'
    );
  });

  it('con un código desconocido usa el detail, después el mensaje del error y si no, el por defecto', () => {
    const conDetail = mensajeDeError(
      conProblema({ status: 409, codigo: 'NUEVO', detail: 'Algo nuevo pasó.' }),
      'Por defecto.'
    );
    const conMensaje = mensajeDeError(new Error('Se cortó.'), 'Por defecto.');
    const sinNada = mensajeDeError(null, 'Por defecto.');

    expect(conDetail).toBe('Algo nuevo pasó.');
    expect(conMensaje).toBe('Se cortó.');
    expect(sinNada).toBe('Por defecto.');
  });
});

describe('los errores por campo de un 400 VALIDACION', () => {
  const validacion = (errores: { campo: string; codigo: string; mensaje: string }[]) =>
    conProblema({ status: 400, codigo: 'VALIDACION', errores });

  it('traduce el código del campo; una pantalla lo puede pisar y si no lo conoce va el mensaje del back', () => {
    const err = validacion([
      { campo: 'email', codigo: 'REQUERIDO', mensaje: 'must not be blank' },
      { campo: 'username', codigo: 'LONGITUD', mensaje: 'size must be between 3 and 30' },
      { campo: 'cbu', codigo: 'CBU_INVALIDO', mensaje: 'El CBU no es válido' },
    ]);

    const errores = erroresPorCampo(err, { LONGITUD: 'Entre 3 y 30 caracteres.' });

    expect(errores).toEqual({
      email: 'Es obligatorio.',
      username: 'Entre 3 y 30 caracteres.',
      cbu: 'El CBU no es válido',
    });
  });

  it('queda el primer error de cada campo y se ignoran los que no tienen campo', () => {
    const err = validacion([
      { campo: 'email', codigo: 'REQUERIDO', mensaje: '' },
      { campo: 'email', codigo: 'FORMATO_INVALIDO', mensaje: '' },
      { campo: '', codigo: 'REQUERIDO', mensaje: '' },
    ]);

    const errores = erroresPorCampo(err);

    expect(errores).toEqual({ email: 'Es obligatorio.' });
  });

  it('con el mensaje del back le agrega el punto; sin mensaje, el del código o uno general', () => {
    const err = validacion([
      { campo: 'valor', codigo: 'RANGO_INVALIDO', mensaje: 'Tiene que ser entre 0 y 100' },
      { campo: 'clave', codigo: 'REQUERIDO', mensaje: '' },
      { campo: 'otro', codigo: 'NUEVO', mensaje: '' },
    ]);

    const errores = mensajesDelBackPorCampo(err);

    expect(errores).toEqual({
      valor: 'Tiene que ser entre 0 y 100.',
      clave: 'Es obligatorio.',
      otro: 'Valor inválido.',
    });
  });

  it('un código de negocio va al campo que le corresponde', () => {
    const err = conProblema({ status: 409, codigo: 'EMAIL_DUPLICADO' });

    const errores = erroresDelFormulario(err, { EMAIL_DUPLICADO: 'email' });

    expect(errores).toEqual({ email: 'Ese email ya está en uso.' });
  });

  it('el código de negocio no pisa un error de validación del mismo campo', () => {
    const err = conProblema({
      status: 409,
      codigo: 'EMAIL_DUPLICADO',
      errores: [{ campo: 'email', codigo: 'FORMATO_INVALIDO', mensaje: '' }],
    });

    const errores = erroresDelFormulario(err, { EMAIL_DUPLICADO: 'email' });

    expect(errores).toEqual({ email: 'El formato no es válido.' });
  });
});
