import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { TorneoInformacion } from '../api/torneoApi';
import {
  aPayload,
  desdeTorneo,
  FormTorneo,
  resumenGrupos,
  textoMargen,
  validarBorrador,
  validarPaso,
} from './validacion';

// Lo que el formulario lee del torneo guardado; el resto del tipo no se usa acá.
const torneo = (campos: Partial<TorneoInformacion> = {}): TorneoInformacion =>
  ({
    nombre: 'Copa Luján',
    disciplina: 'Fútbol 5',
    descripcion: null,
    formato: 'ELIMINACION_DIRECTA',
    reglasGrupos: null,
    modalidad: 'PRESENCIAL',
    tipoParticipante: 'INDIVIDUAL',
    sede: 'Club Luján',
    canchas: ['Cancha 1'],
    fechaInicio: null,
    fechaFin: null,
    cierreInscripcionEn: null,
    reglamentoTexto: 'Dos tiempos de 20 minutos.',
    cupoMaximo: 16,
    cupoMinimo: 4,
    tamanioEquipo: null,
    nominaMaxima: null,
    ...campos,
  }) as TorneoInformacion;

// Las fechas de los inputs son hora local, como las escribe el navegador: da lo mismo la zona del CI.
const FORM: FormTorneo = {
  nombre: 'Copa Luján',
  disciplina: 'Fútbol 5',
  formato: 'ELIMINACION_DIRECTA',
  modalidad: 'PRESENCIAL',
  tipoParticipante: 'INDIVIDUAL',
  sede: 'Club Luján',
  canchas: ['Cancha 1'],
  fechaInicio: '2026-12-20T10:00',
  fechaFin: '2026-12-21T20:00',
  cierreInscripcionEn: '2026-12-18T10:00',
  reglamentoTexto: 'Dos tiempos de 20 minutos.',
  cupoMaximo: '16',
  cupoMinimo: '4',
  tamanioEquipo: '',
  nominaMaxima: '',
  tamanioGrupo: '4',
  clasificanPorGrupo: '2',
  puntosVictoria: '3',
  puntosEmpate: '1',
};
const form = (cambios: Partial<FormTorneo> = {}): FormTorneo => ({ ...FORM, ...cambios });
const CON_GRUPOS: Partial<FormTorneo> = {
  formato: 'GRUPOS_Y_ELIMINACION',
  cupoMaximo: '16',
  cupoMinimo: '12',
};

const LIMITES = { cupoTope: 64, margenCierreInicioMin: 60 };

describe('el formulario del asistente desde el torneo guardado', () => {
  test('sin torneo arranca vacío, en eliminación directa y con las reglas de grupos de Fede', () => {
    const f = desdeTorneo(null);

    expect(f).toEqual({
      nombre: '',
      disciplina: '',
      formato: 'ELIMINACION_DIRECTA',
      modalidad: '',
      tipoParticipante: '',
      sede: '',
      canchas: [],
      fechaInicio: '',
      fechaFin: '',
      cierreInscripcionEn: '',
      reglamentoTexto: '',
      cupoMaximo: '',
      cupoMinimo: '',
      tamanioEquipo: '',
      nominaMaxima: '',
      tamanioGrupo: '4',
      clasificanPorGrupo: '2',
      puntosVictoria: '3',
      puntosEmpate: '1',
    });
  });

  test('los números pasan a texto, lo que falta queda vacío y las reglas de grupos son las guardadas', () => {
    const guardado = torneo({
      cupoMinimo: null,
      tipoParticipante: 'EQUIPO',
      tamanioEquipo: 5,
      nominaMaxima: 8,
      formato: 'GRUPOS_Y_ELIMINACION',
      reglasGrupos: { tamanioGrupo: 5, clasificanPorGrupo: 1, puntosVictoria: 2, puntosEmpate: 0 },
    });

    const f = desdeTorneo(guardado);

    expect(f).toMatchObject({
      cupoMaximo: '16',
      cupoMinimo: '',
      tamanioEquipo: '5',
      nominaMaxima: '8',
      tamanioGrupo: '5',
      clasificanPorGrupo: '1',
      puntosVictoria: '2',
      puntosEmpate: '0',
    });
  });

  test('las fechas van al input en hora local y hasta los minutos', () => {
    const guardado = torneo({ fechaInicio: new Date(2026, 11, 20, 18, 30, 45).toISOString() });

    const f = desdeTorneo(guardado);

    expect(f.fechaInicio).toBe('2026-12-20T18:30');
  });
});

describe('lo que se manda al back en los pasos 1 y 2', () => {
  test('online no lleva sede ni canchas aunque hayan quedado cargadas', () => {
    const payload = aPayload(form({ modalidad: 'ONLINE' }));

    expect(payload.sede).toBeNull();
    expect(payload.canchas).toEqual([]);
  });

  test('individual no lleva tamaño de equipo ni nómina aunque hayan quedado cargados', () => {
    const payload = aPayload(form({ tamanioEquipo: '5', nominaMaxima: '8' }));

    expect(payload.tamanioEquipo).toBeNull();
    expect(payload.nominaMaxima).toBeNull();
  });

  test('por equipos manda el tamaño y la nómina como números', () => {
    const payload = aPayload(
      form({ tipoParticipante: 'EQUIPO', tamanioEquipo: '5', nominaMaxima: '8' })
    );

    expect(payload.tamanioEquipo).toBe(5);
    expect(payload.nominaMaxima).toBe(8);
  });

  test('recorta los textos y lo vacío va en null', () => {
    const f = form({
      nombre: '  Copa Luján  ',
      modalidad: '',
      tipoParticipante: '',
      sede: '   ',
      reglamentoTexto: '  ',
      cupoMinimo: '',
    });

    const payload = aPayload(f);

    expect(payload).toMatchObject({
      nombre: 'Copa Luján',
      modalidad: null,
      tipoParticipante: null,
      sede: null,
      reglamentoTexto: null,
      cupoMaximo: 16,
      cupoMinimo: null,
    });
  });

  test('las reglas de grupos van solo con fase de grupos', () => {
    const conGrupos = aPayload(form({ formato: 'GRUPOS_Y_ELIMINACION' }));
    const sinGrupos = aPayload(form());

    expect(conGrupos.reglasGrupos).toEqual({
      tamanioGrupo: 4,
      clasificanPorGrupo: 2,
      puntosVictoria: 3,
      puntosEmpate: 1,
    });
    expect(sinGrupos.reglasGrupos).toBeNull();
  });

  test('una fecha que no se tocó va tal cual estaba guardada, con segundos y milésimas', () => {
    const guardado = torneo({ fechaInicio: '2026-12-20T13:00:45.500Z' });

    const payload = aPayload(desdeTorneo(guardado), guardado);

    expect(payload.fechaInicio).toBe('2026-12-20T13:00:45.500Z');
  });

  test('una fecha cambiada se manda en UTC', () => {
    const guardado = torneo({ fechaInicio: '2026-12-20T13:00:45.500Z' });

    const payload = aPayload(
      { ...desdeTorneo(guardado), fechaInicio: '2026-12-21T10:00' },
      guardado
    );

    expect(payload.fechaInicio).toBe(new Date(2026, 11, 21, 10, 0).toISOString());
  });

  test('la descripción, que el formulario no muestra, sale del torneo guardado', () => {
    const conGuardado = aPayload(form(), torneo({ descripcion: 'Torneo anual del club' }));
    const sinGuardado = aPayload(form());

    expect(conGuardado.descripcion).toBe('Torneo anual del club');
    expect(sinGuardado.descripcion).toBeNull();
  });
});

describe('el margen entre el cierre y el inicio en texto', () => {
  test.each([
    [60, '1 h'],
    [90, '90 min'],
    [0, '0 min'],
  ])('%i minutos → %s', (minutos, esperado) => {
    const texto = textoMargen(minutos);

    expect(texto).toBe(esperado);
  });
});

describe('validación del borrador', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 3, 12, 0));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  test('un borrador completo y coherente no marca nada', () => {
    const errores = validarBorrador(form(), LIMITES);

    expect(errores).toEqual({});
  });

  test('pide nombre y disciplina', () => {
    const errores = validarBorrador(form({ nombre: '  ', disciplina: '' }), LIMITES);

    expect(errores).toEqual({
      nombre: 'Poné el nombre del torneo.',
      disciplina: 'Elegí el deporte o escribí cuál es.',
    });
  });

  test('el reglamento escrito llega hasta 2000 caracteres', () => {
    const justo = validarBorrador(form({ reglamentoTexto: 'x'.repeat(2000) }), LIMITES);
    const pasado = validarBorrador(form({ reglamentoTexto: 'x'.repeat(2001) }), LIMITES);

    expect(justo).toEqual({});
    expect(pasado).toEqual({ reglamentoTexto: 'No puede superar los 2000 caracteres.' });
  });

  test.each([
    ['PRESENCIAL', 'Un torneo presencial necesita sede.'],
    ['ONLINE', undefined],
  ] as const)('%s sin sede → %s', (modalidad, esperado) => {
    const errores = validarBorrador(form({ modalidad, sede: ' ' }), LIMITES);

    expect(errores.sede).toBe(esperado);
  });

  test('el inicio tiene que ser una fecha futura', () => {
    const errores = validarBorrador(form({ fechaInicio: '2026-12-03T11:00' }), LIMITES);

    expect(errores.fechaInicio).toBe('Tiene que ser una fecha futura.');
  });

  test('en el ambiente de prueba acepta fechas pasadas pero exige el orden (PICA-448)', () => {
    const f = form({
      cierreInscripcionEn: '2026-11-01T10:00',
      fechaInicio: '2026-11-02T10:00',
      fechaFin: '2026-11-01T20:00',
    });

    const errores = validarBorrador(f, { ...LIMITES, sinValidarFechas: true });

    expect(errores).toEqual({ fechaFin: 'No puede ser anterior al inicio.' });
  });

  test('de un torneo publicado no marca la fecha pasada que no se cambió', () => {
    const publicado = form({ cierreInscripcionEn: '2026-12-01T10:00' });

    const errores = validarBorrador(publicado, LIMITES, publicado);

    expect(errores).toEqual({});
  });

  test('el fin no puede ser anterior al inicio', () => {
    const errores = validarBorrador(form({ fechaFin: '2026-12-20T09:59' }), LIMITES);

    expect(errores).toEqual({ fechaFin: 'No puede ser anterior al inicio.' });
  });

  test('la inscripción cierra antes del inicio', () => {
    const errores = validarBorrador(form({ cierreInscripcionEn: '2026-12-20T10:01' }), LIMITES);

    expect(errores).toEqual({
      cierreInscripcionEn: 'La inscripción tiene que cerrar antes del inicio.',
    });
  });

  test.each([
    [
      60,
      '2026-12-20T09:30',
      'La inscripción tiene que cerrar al menos 1 h antes del inicio, para programar los partidos y el check-in.',
    ],
    [60, '2026-12-20T09:00', undefined],
    [
      90,
      '2026-12-20T09:00',
      'La inscripción tiene que cerrar al menos 90 min antes del inicio, para programar los partidos y el check-in.',
    ],
  ])(
    'con un margen de %i min y el cierre el %s (inicio 10:00) → %s',
    (margenCierreInicioMin, cierreInscripcionEn, esperado) => {
      const errores = validarBorrador(form({ cierreInscripcionEn }), {
        cupoTope: 64,
        margenCierreInicioMin,
      });

      expect(errores.cierreInscripcionEn).toBe(esperado);
    }
  );

  test.each(['1', '65'])('un cupo máximo de %s está fuera de 2 a 64', (cupoMaximo) => {
    const errores = validarBorrador(form({ cupoMaximo, cupoMinimo: '' }), LIMITES);

    expect(errores).toEqual({ cupoMaximo: 'Tiene que ser entre 2 y 64.' });
  });

  test('hacen falta al menos 2 para iniciar', () => {
    const errores = validarBorrador(form({ cupoMinimo: '1' }), LIMITES);

    expect(errores).toEqual({ cupoMinimo: 'Hacen falta al menos 2 para iniciar.' });
  });

  test('el mínimo no puede pasar al máximo', () => {
    const errores = validarBorrador(form({ cupoMaximo: '8', cupoMinimo: '9' }), LIMITES);

    expect(errores).toEqual({ cupoMinimo: 'No puede ser mayor que el cupo máximo.' });
  });

  test('con el máximo mal no compara el mínimo contra él', () => {
    const errores = validarBorrador(form({ cupoMaximo: '70', cupoMinimo: '65' }), LIMITES);

    expect(errores).toEqual({ cupoMaximo: 'Tiene que ser entre 2 y 64.' });
  });

  test('por equipos, los titulares son 1 o más', () => {
    const f = form({ tipoParticipante: 'EQUIPO', tamanioEquipo: '0', nominaMaxima: '' });

    const errores = validarBorrador(f, LIMITES);

    expect(errores).toEqual({ tamanioEquipo: 'Tiene que ser 1 o más.' });
  });

  test('por equipos, la nómina no puede ser menor que los titulares', () => {
    const f = form({ tipoParticipante: 'EQUIPO', tamanioEquipo: '5', nominaMaxima: '4' });

    const errores = validarBorrador(f, LIMITES);

    expect(errores).toEqual({ nominaMaxima: 'No puede ser menor que los titulares.' });
  });

  test('individual no mira el tamaño ni la nómina', () => {
    const errores = validarBorrador(form({ tamanioEquipo: '0', nominaMaxima: 'x' }), LIMITES);

    expect(errores).toEqual({});
  });

  test('con grupos de 4 donde pasan 2, 16 de cupo y 12 de mínimo cierra', () => {
    const errores = validarBorrador(form(CON_GRUPOS), LIMITES);

    expect(errores).toEqual({});
  });

  test.each([
    [{ tamanioGrupo: '2' }, { tamanioGrupo: 'Tiene que ser entre 3 y 8.' }],
    [
      { clasificanPorGrupo: '4' },
      { clasificanPorGrupo: 'Tiene que pasar al menos 1 y menos que los del grupo.' },
    ],
    [{ puntosVictoria: '11' }, { puntosVictoria: 'Tiene que ser entre 1 y 10.' }],
    [{ puntosEmpate: '3' }, { puntosEmpate: 'Tiene que ser menos que por ganar.' }],
  ])('reglas de grupos %o → %o', (reglas, esperado) => {
    const errores = validarBorrador(form({ ...CON_GRUPOS, ...reglas }), LIMITES);

    expect(errores).toEqual(esperado);
  });

  test('con grupos, el cupo tiene que llenar los grupos', () => {
    const errores = validarBorrador(form({ ...CON_GRUPOS, cupoMaximo: '18' }), LIMITES);

    expect(errores).toEqual({
      cupoMaximo: 'Tiene que ser múltiplo de 4, para que los grupos queden completos.',
    });
  });

  test('con grupos, los que pasan a la llave tienen que ser una potencia de 2', () => {
    const f = form({ ...CON_GRUPOS, cupoMaximo: '12', cupoMinimo: '9' });

    const errores = validarBorrador(f, LIMITES);

    // 12 / 4 = 3 grupos, y pasan 2 de cada uno
    expect(errores).toEqual({
      clasificanPorGrupo: 'Con 3 grupos pasan 6 a la llave: tienen que ser 2, 4, 8, 16…',
    });
  });

  test('con grupos, el mínimo tiene que llenar cada grupo con uno más de los que pasan', () => {
    const errores = validarBorrador(form({ ...CON_GRUPOS, cupoMinimo: '8' }), LIMITES);

    // 4 grupos de 3 (los 2 que pasan más uno)
    expect(errores).toEqual({
      cupoMinimo: 'Con 4 grupos hacen falta al menos 12: en cada grupo, uno más que los que pasan.',
    });
  });
});

describe('el resumen de la fase de grupos', () => {
  test('16 en grupos de 4 donde pasan 2: 4 grupos, 8 a la llave y 12 para iniciar', () => {
    const resumen = resumenGrupos(form(CON_GRUPOS));

    expect(resumen).toEqual({ grupos: 4, aLaLlave: 8, necesarios: 12 });
  });

  test.each([
    ['18', '4'],
    ['', '4'],
  ])('con cupo "%s" y grupos de "%s" no hay resumen', (cupoMaximo, tamanioGrupo) => {
    const resumen = resumenGrupos(form({ ...CON_GRUPOS, cupoMaximo, tamanioGrupo }));

    expect(resumen).toBeNull();
  });
});

describe('para pasar de paso', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 3, 12, 0));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  test('el paso 1 vacío pide todo lo suyo', () => {
    const errores = validarPaso(1, desdeTorneo(null), LIMITES);

    expect(errores).toEqual({
      nombre: 'Poné el nombre del torneo.',
      disciplina: 'Elegí el deporte o escribí cuál es.',
      modalidad: 'Elegí si es presencial u online.',
      tipoParticipante: 'Elegí si se inscriben jugadores o equipos.',
      fechaInicio: 'Poné la fecha de inicio.',
      cierreInscripcionEn: 'Poné hasta cuándo se inscriben.',
      reglamentoTexto: 'Escribí el reglamento o adjuntá el PDF.',
    });
  });

  test('con el PDF subido el reglamento escrito es opcional', () => {
    const errores = validarPaso(1, form({ reglamentoTexto: '' }), LIMITES, true);

    expect(errores).toEqual({});
  });

  test('el paso 2 por equipos pide cupos, titulares y nómina', () => {
    const f = form({
      tipoParticipante: 'EQUIPO',
      cupoMaximo: '',
      cupoMinimo: ' ',
      tamanioEquipo: '',
      nominaMaxima: '',
    });

    const errores = validarPaso(2, f, LIMITES);

    expect(errores).toEqual({
      cupoMaximo: 'Elegí el cupo.',
      cupoMinimo: 'Poné el mínimo para iniciar.',
      tamanioEquipo: 'Poné cuántos titulares tiene cada equipo.',
      nominaMaxima: 'Poné el máximo de la nómina.',
    });
  });

  test('el paso 2 individual no pide titulares ni nómina', () => {
    const errores = validarPaso(2, form(), LIMITES);

    expect(errores).toEqual({});
  });
});
