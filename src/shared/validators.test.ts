import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import {
  DatosRifaForm,
  getTodayDateString,
  sumaPorcentajes,
  validateDatosRifa,
  validateDocumento,
  validateFechaNacimiento,
  validateNombreApellido,
  validatePasswordRequirements,
  validatePremios,
} from './validators';

// Las fechas se arman con la hora local, igual que las leen las funciones: así da lo mismo la zona del CI.
const HOY_AL_MEDIODIA = new Date(2026, 11, 3, 12, 0);

describe('la fecha de hoy para los inputs de fecha', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  test('es la fecha local, aunque sea un minuto antes de la medianoche', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 3, 23, 59));

    const hoy = getTodayDateString();

    expect(hoy).toBe('2026-12-03');
  });
});

describe('requisitos de la contraseña', () => {
  test('con 8 caracteres, una mayúscula y un número es válida y no lleva mensaje', () => {
    const resultado = validatePasswordRequirements('Abcdefg1');

    expect(resultado).toEqual({
      isValid: true,
      hasMinLength: true,
      hasUppercase: true,
      hasNumber: true,
      errorMessage: undefined,
    });
  });

  test.each([
    ['Abcdef1', { hasMinLength: false, hasUppercase: true, hasNumber: true }],
    ['abcdefg1', { hasMinLength: true, hasUppercase: false, hasNumber: true }],
    ['Abcdefgh', { hasMinLength: true, hasUppercase: true, hasNumber: false }],
  ])('"%s" marca qué requisito le falta y no es válida', (password, requisitos) => {
    const resultado = validatePasswordRequirements(password);

    expect(resultado).toEqual({
      isValid: false,
      ...requisitos,
      errorMessage: 'La contraseña debe tener al menos 8 caracteres, una mayúscula y un número.',
    });
  });
});

describe('nombre y apellido', () => {
  test('vacío y obligatorio lo pide con la etiqueta del campo', () => {
    const error = validateNombreApellido('   ', 'El apellido');

    expect(error).toBe('El apellido es obligatorio.');
  });

  test('vacío y opcional no marca nada', () => {
    const error = validateNombreApellido('', 'El apellido', false);

    expect(error).toBeNull();
  });

  test('con números no se acepta', () => {
    const error = validateNombreApellido('Juan2', 'El nombre');

    expect(error).toBe('El nombre no puede contener números.');
  });

  test('hasta 100 caracteres entra y con 101 no', () => {
    const cien = validateNombreApellido('a'.repeat(100));
    const cientoUno = validateNombreApellido('a'.repeat(101));

    expect(cien).toBeNull();
    expect(cientoUno).toBe('El campo no puede superar los 100 caracteres.');
  });
});

describe('número de documento según el tipo', () => {
  test('vacío y obligatorio lo pide; opcional no marca nada', () => {
    const obligatorio = validateDocumento('  ', 'DNI');
    const opcional = validateDocumento('', 'DNI', false);

    expect(obligatorio).toBe('El número de documento es obligatorio.');
    expect(opcional).toBeNull();
  });

  test('no se acepta con puntos, guiones ni espacios', () => {
    const error = validateDocumento('12.345.678', 'DNI');

    expect(error).toBe('El número de documento no debe contener puntos, guiones ni espacios.');
  });

  test.each([
    ['1234567', 'DNI', null],
    ['123456789', 'LE', 'LE: el número debe tener 7 u 8 dígitos.'],
    ['1234567A', 'DNI', 'DNI: el número solo puede contener dígitos.'],
    ['1234567', 'lc', null],
  ])('%s con tipo %s (solo dígitos, 7 u 8) → %s', (numero, tipo, esperado) => {
    const error = validateDocumento(numero, tipo);

    expect(error).toBe(esperado);
  });

  test.each([
    ['A1234', 'CI', null],
    ['AB12', 'PASAPORTE', 'PASAPORTE: debe tener entre 5 y 20 caracteres.'],
    ['AB_1234', 'PASAPORTE', 'PASAPORTE: solo puede contener letras y números.'],
    ['ABCDEF', 'CI', 'CI: el número es alfanumérico y lleva al menos un dígito.'],
  ])('%s con tipo %s (alfanumérico de 5 a 20) → %s', (numero, tipo, esperado) => {
    const error = validateDocumento(numero, tipo);

    expect(error).toBe(esperado);
  });

  test('un tipo que no está en la lista no se acepta', () => {
    const error = validateDocumento('20123456789', 'CUIT');

    expect(error).toBe('Tipo de documento no válido.');
  });
});

describe('fecha de nacimiento', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(HOY_AL_MEDIODIA);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  test('vacía es opcional salvo que se pida', () => {
    const opcional = validateFechaNacimiento('');
    const obligatoria = validateFechaNacimiento('', true);

    expect(opcional).toBeNull();
    expect(obligatoria).toBe('La fecha de nacimiento es obligatoria.');
  });

  test.each([
    ['2026-12-04', 'La fecha de nacimiento no puede ser una fecha futura.'],
    ['2026-12-03', null],
    ['1900-01-01', null],
    ['1899-12-31', 'La fecha de nacimiento debe ser posterior a 1900.'],
  ])('%s → %s', (fecha, esperado) => {
    const error = validateFechaNacimiento(fecha);

    expect(error).toBe(esperado);
  });
});

describe('datos generales de la rifa', () => {
  const VALIDOS: DatosRifaForm = {
    titulo: 'Rifa del club',
    numeroDesde: '1',
    numeroHasta: '100',
    precioNumero: '500',
    inicioVenta: 'FECHA',
    ventaDesde: '2026-12-05T10:00',
    ventaHasta: '2026-12-20T20:00',
    fechaSorteo: '2026-12-21T18:00',
    torneoId: '',
    pctDestinadoTorneo: '',
  };
  const datos = (cambios: Partial<DatosRifaForm> = {}): DatosRifaForm => ({
    ...VALIDOS,
    ...cambios,
  });

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(HOY_AL_MEDIODIA);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  test('con todo bien cargado no marca nada', () => {
    const errores = validateDatosRifa(datos());

    expect(errores).toEqual({});
  });

  test.each([
    ['   ', 'El título es obligatorio.'],
    ['x'.repeat(101), 'El título no puede superar los 100 caracteres.'],
  ])('título "%s" → %s', (titulo, esperado) => {
    const errores = validateDatosRifa(datos({ titulo }));

    expect(errores.titulo).toBe(esperado);
  });

  test.each(['', '1.5'])('"%s" no es un número inicial válido', (numeroDesde) => {
    const errores = validateDatosRifa(datos({ numeroDesde }));

    expect(errores.numeroDesde).toBe('Ingresá un número entero mayor o igual a 0.');
  });

  test('el rango puede empezar en 0 y tener un solo número', () => {
    const errores = validateDatosRifa(datos({ numeroDesde: '0', numeroHasta: '0' }));

    expect(errores).toEqual({});
  });

  test('el número final no puede ser menor que el inicial', () => {
    const errores = validateDatosRifa(datos({ numeroDesde: '50', numeroHasta: '49' }));

    expect(errores.numeroHasta).toBe('Tiene que ser mayor o igual que el número inicial.');
  });

  test('con el inicial mal no compara el final contra él', () => {
    const errores = validateDatosRifa(datos({ numeroDesde: 'abc', numeroHasta: '1' }));

    expect(errores).toEqual({ numeroDesde: 'Ingresá un número entero mayor o igual a 0.' });
  });

  test('no se achica el rango por debajo de los premios ya cargados', () => {
    const conCuatro = validateDatosRifa(datos({ numeroDesde: '1', numeroHasta: '3' }), 4);
    const conTres = validateDatosRifa(datos({ numeroDesde: '1', numeroHasta: '3' }), 3);

    expect(conCuatro.numeroHasta).toBe('La rifa tiene 4 premios: no puede tener menos números.');
    expect(conTres.numeroHasta).toBeUndefined();
  });

  test.each([
    ['0', 'El precio tiene que ser mayor a 0.'],
    // con coma no es un número para Number(): se escribe con punto
    ['10,5', 'El precio tiene que ser mayor a 0.'],
    ['10.555', 'Hasta 2 decimales.'],
  ])('precio "%s" → %s', (precioNumero, esperado) => {
    const errores = validateDatosRifa(datos({ precioNumero }));

    expect(errores.precioNumero).toBe(esperado);
  });

  test('si la venta arranca al publicar, el fin es obligatorio', () => {
    const errores = validateDatosRifa(
      datos({ inicioVenta: 'AL_PUBLICAR', ventaDesde: '', ventaHasta: '', fechaSorteo: '' })
    );

    expect(errores).toEqual({ ventaHasta: 'Completá el fin de la venta.' });
  });

  test('si la venta arranca al publicar, no mira la fecha de inicio aunque sea pasada', () => {
    const errores = validateDatosRifa(
      datos({ inicioVenta: 'AL_PUBLICAR', ventaDesde: '2026-11-01T10:00' })
    );

    expect(errores).toEqual({});
  });

  test.each([
    ['2026-12-05T10:00', '', 'ventaHasta'],
    ['', '2026-12-20T20:00', 'ventaDesde'],
  ] as const)(
    'con fecha, inicio "%s" y fin "%s": marca la que falta (%s)',
    (ventaDesde, ventaHasta, campo) => {
      const errores = validateDatosRifa(datos({ ventaDesde, ventaHasta, fechaSorteo: '' }));

      expect(errores).toEqual({ [campo]: 'Las dos fechas van juntas: completá ambas o ninguna.' });
    }
  );

  test('sin ninguna de las dos fechas de venta el borrador se guarda igual', () => {
    const errores = validateDatosRifa(datos({ ventaDesde: '', ventaHasta: '', fechaSorteo: '' }));

    expect(errores).toEqual({});
  });

  test('el inicio de la venta no puede ser de ayer', () => {
    const errores = validateDatosRifa(datos({ ventaDesde: '2026-12-02T23:00' }));

    expect(errores.ventaDesde).toBe('No puede ser anterior a hoy.');
  });

  test('el inicio puede ser de hoy aunque esa hora ya haya pasado', () => {
    const errores = validateDatosRifa(datos({ ventaDesde: '2026-12-03T08:00' }));

    expect(errores.ventaDesde).toBeUndefined();
  });

  test('un inicio pasado que no se cambió desde el borrador se acepta (PICA-287)', () => {
    const errores = validateDatosRifa(
      datos({ ventaDesde: '2026-12-01T10:00' }),
      0,
      0,
      null,
      '2026-12-01T10:00'
    );

    expect(errores.ventaDesde).toBeUndefined();
  });

  test('la venta no empieza antes de que se publique el torneo', () => {
    const torneo = { publicadoEn: '2026-12-10T15:00:00Z', fechaInicio: null, fechaFin: null };

    const errores = validateDatosRifa(
      datos({ torneoId: '9', pctDestinadoTorneo: '10' }),
      0,
      0,
      torneo
    );

    expect(errores).toEqual({
      ventaDesde: 'No puede empezar antes de que se publique el torneo.',
    });
  });

  test('el fin de la venta tiene que ser posterior al inicio', () => {
    const errores = validateDatosRifa(
      datos({ ventaDesde: '2026-12-05T10:00', ventaHasta: '2026-12-05T10:00' })
    );

    expect(errores.ventaHasta).toBe('Tiene que ser posterior al inicio de la venta.');
  });

  test('la venta no puede terminar en el pasado', () => {
    const errores = validateDatosRifa(
      datos({ inicioVenta: 'AL_PUBLICAR', ventaHasta: '2026-12-03T11:00', fechaSorteo: '' })
    );

    expect(errores).toEqual({ ventaHasta: 'La venta no puede terminar en el pasado.' });
  });

  test.each([
    [
      '2026-12-10T15:00:00Z',
      '2026-12-15T15:00:00Z',
      'La fecha debe ser anterior a la finalización del torneo.',
    ],
    ['2026-12-15T15:00:00Z', null, 'La fecha debe ser anterior al inicio del torneo.'],
  ])(
    'una venta hasta el 20/12 con un torneo que empieza el %s y termina el %s → %s',
    (fechaInicio, fechaFin, esperado) => {
      const torneo = { publicadoEn: null, fechaInicio, fechaFin };

      const errores = validateDatosRifa(
        datos({ torneoId: '9', pctDestinadoTorneo: '10' }),
        0,
        0,
        torneo
      );

      expect(errores.ventaHasta).toBe(esperado);
    }
  );

  test('el sorteo no puede ser en el pasado', () => {
    const errores = validateDatosRifa(datos({ fechaSorteo: '2026-12-03T11:59' }));

    expect(errores).toEqual({ fechaSorteo: 'El sorteo no puede ser en el pasado.' });
  });

  test('el sorteo tiene que ser después del fin de la venta', () => {
    const errores = validateDatosRifa(datos({ fechaSorteo: '2026-12-20T20:00' }));

    expect(errores).toEqual({
      fechaSorteo: 'El sorteo tiene que ser después de que termina la venta.',
    });
  });

  test('un año de cinco cifras es una fecha inválida', () => {
    const errores = validateDatosRifa(datos({ ventaHasta: '20261-12-20T20:00', fechaSorteo: '' }));

    expect(errores).toEqual({ ventaHasta: 'Fecha inválida.' });
  });

  test.each([
    ['5.5', 'Tiene que ser un número entero de 0 a 99.'],
    ['100', 'Tiene que ser un número entero de 0 a 99.'],
    ['99', undefined],
  ])('con torneo, lo destinado "%s" → %s', (pctDestinadoTorneo, esperado) => {
    const errores = validateDatosRifa(datos({ torneoId: '9', pctDestinadoTorneo }));

    expect(errores.pctDestinadoTorneo).toBe(esperado);
  });

  test('lo destinado al torneo más los premios cargados no pasa de 100', () => {
    const pasa = validateDatosRifa(datos({ torneoId: '9', pctDestinadoTorneo: '30' }), 0, 80);
    const justo = validateDatosRifa(datos({ torneoId: '9', pctDestinadoTorneo: '20' }), 0, 80);

    expect(pasa.pctDestinadoTorneo).toBe(
      'Con los premios cargados suma 110%: no puede pasar de 100.'
    );
    expect(justo.pctDestinadoTorneo).toBeUndefined();
  });

  test('sin torneo no mira lo destinado', () => {
    const errores = validateDatosRifa(datos({ torneoId: '', pctDestinadoTorneo: 'abc' }));

    expect(errores).toEqual({});
  });
});

describe('premios de la rifa', () => {
  test('premios válidos que suman 100 no marcan nada', () => {
    const premios = [
      { pct: '60', descripcion: 'Moto' },
      { pct: '40', descripcion: '' },
    ];

    const errores = validatePremios(premios, 100);

    expect(errores).toEqual({ general: undefined, porFila: {} });
  });

  test.each(['0', '101', '12.5'])('"%s" no es un porcentaje de premio válido', (pct) => {
    const premios = [
      { pct: '50', descripcion: '' },
      { pct, descripcion: '' },
    ];

    const errores = validatePremios(premios, 100);

    expect(errores.porFila).toEqual({
      1: 'El porcentaje tiene que ser un número entero de 1 a 100.',
    });
  });

  test('la descripción admite hasta 255 caracteres', () => {
    const premios = [
      { pct: '50', descripcion: 'x'.repeat(255) },
      { pct: '50', descripcion: 'x'.repeat(256) },
    ];

    const errores = validatePremios(premios, 100);

    expect(errores.porFila).toEqual({
      1: 'La descripción no puede superar los 255 caracteres.',
    });
  });

  test('los premios no pueden sumar más de 100', () => {
    const premios = [
      { pct: '60', descripcion: '' },
      { pct: '50', descripcion: '' },
    ];

    const errores = validatePremios(premios, 100);

    expect(errores.general).toBe('Los premios suman 110%: no pueden pasar de 100.');
  });

  test('con torneo, lo destinado entra en la suma y el mensaje lo nombra', () => {
    const premios = [{ pct: '95', descripcion: '' }];

    const errores = validatePremios(premios, 100, 10);

    expect(errores.general).toBe('El torneo y los premios suman 105%: no pueden pasar de 100.');
  });

  test('no puede haber más premios que números', () => {
    const premios = [
      { pct: '50', descripcion: '' },
      { pct: '30', descripcion: '' },
      { pct: '20', descripcion: '' },
    ];

    const errores = validatePremios(premios, 2);

    expect(errores.general).toBe('Hay 3 premios y la rifa tiene solo 2 números.');
  });

  test('la suma cuenta como 0 lo que no es número', () => {
    const premios = [
      { pct: '50', descripcion: '' },
      { pct: 'abc', descripcion: '' },
      { pct: '20', descripcion: '' },
      { pct: '', descripcion: '' },
    ];

    const suma = sumaPorcentajes(premios);

    expect(suma).toBe(70);
  });
});
