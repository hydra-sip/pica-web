import { describe, expect, test } from 'vitest';
import {
  fecha,
  fechaHora,
  inputLocalAIso,
  isoAInputLocal,
  pesos,
  valorInscripcion,
} from './formato';

// Intl separa el signo $ del número con un espacio duro (U+00A0).
// Las fechas se arman con la hora local, como las muestran estas funciones: da lo mismo la zona del CI.

describe('montos en pesos', () => {
  test.each([
    [1500, '$\u00a01.500,00'],
    ['2500.5', '$\u00a02.500,50'],
  ])('%s → %s', (monto, esperado) => {
    const texto = pesos(monto);

    expect(texto).toBe(esperado);
  });

  test.each([null, 'abc'])('sin un monto que se pueda leer (%s) muestra un guion', (monto) => {
    const texto = pesos(monto);

    expect(texto).toBe('-');
  });
});

describe('el valor de la inscripción', () => {
  test.each([
    ['0', 'Gratuito'],
    [5000, '$\u00a05.000,00'],
    [null, '-'],
  ])('%s → %s', (monto, esperado) => {
    const texto = valorInscripcion(monto);

    expect(texto).toBe(esperado);
  });
});

describe('fechas para mostrar', () => {
  test('una fecha sola se muestra ese mismo día, sin correrse por la zona horaria', () => {
    const texto = fecha('2000-05-10');

    expect(texto).toBe('10/05/2000');
  });

  test('de una fecha con hora muestra solo el día, con dos cifras', () => {
    const texto = fecha(new Date(2026, 0, 5, 23, 59));

    expect(texto).toBe('05/01/2026');
  });

  test('con hora, la muestra en 24 h y con dos cifras', () => {
    const texto = fechaHora(new Date(2026, 9, 24, 8, 5));

    expect(texto).toBe('24/10/2026 08:05');
  });

  test('una fecha sola con hora es la medianoche', () => {
    const texto = fechaHora('2026-10-24');

    expect(texto).toBe('24/10/2026 00:00');
  });

  test.each([null, 'no-es-fecha', new Date(Number.NaN)])(
    'sin una fecha válida (%s) muestra un guion',
    (valor) => {
      const conDia = fecha(valor);
      const conHora = fechaHora(valor);

      expect(conDia).toBe('-');
      expect(conHora).toBe('-');
    }
  );
});

describe('los <input type="datetime-local">', () => {
  test('el ISO de la API va al input en hora local y hasta los minutos', () => {
    const iso = new Date(2026, 9, 24, 18, 30, 45, 500).toISOString();

    const valor = isoAInputLocal(iso);

    expect(valor).toBe('2026-10-24T18:30');
  });

  test('lo que se escribe en el input vuelve igual después de ir y volver de la API', () => {
    const iso = inputLocalAIso('2026-10-24T18:30');

    const valor = isoAInputLocal(iso);

    expect(valor).toBe('2026-10-24T18:30');
  });

  test('vacío va como null a la API y vuelve vacío al input', () => {
    const iso = inputLocalAIso('');
    const valor = isoAInputLocal(null);

    expect(iso).toBeNull();
    expect(valor).toBe('');
  });
});
