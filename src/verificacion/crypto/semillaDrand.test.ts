import { afterEach, describe, expect, test, vi } from 'vitest';
import { consultarDrand, semillaEsDeLaFirma } from './semillaDrand';

// La ronda 1000 de drand quicknet, como la usa DrandTest en pica-back.
const RONDA = 1000;
const FIRMA =
  'b44679b9a59af2ec876b1a6b1ad52ea9b1615fc3982b19576350f93447cb1125e342b73a8dd2bacbe47e4b6b63ed5e39';
const RANDOMNESS = 'fe290beca10872ef2fb164d2aa4442de4566183ec51c56ff3cd603d930e54fdd';
const URL_RONDA = 'https://api.drand.sh/52db9ba7/public/1000';

describe('la semilla es el SHA-256 de la firma de la ronda', () => {
  test('el randomness de la ronda 1000 sale de su firma', async () => {
    const valida = await semillaEsDeLaFirma(RANDOMNESS, FIRMA);

    expect(valida).toBe(true);
  });

  test('la firma en mayúsculas da lo mismo', async () => {
    const valida = await semillaEsDeLaFirma(RANDOMNESS, FIRMA.toUpperCase());

    expect(valida).toBe(true);
  });

  test('otra semilla no sale de esa firma', async () => {
    const valida = await semillaEsDeLaFirma('0'.repeat(64), FIRMA);

    expect(valida).toBe(false);
  });

  test.each(['', 'abc', 'zz'])(
    'una firma que no es hexadecimal de a pares ("%s") no vale',
    async (firma) => {
      const valida = await semillaEsDeLaFirma(RANDOMNESS, firma);

      expect(valida).toBe(false);
    }
  );
});

describe('la consulta directa a drand', () => {
  const responde = (status: number, pulso: unknown = {}) =>
    vi.fn().mockResolvedValue(new Response(JSON.stringify(pulso), { status }));

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  test('coincide si drand devuelve esa ronda con la misma semilla y firma', async () => {
    const fetch = responde(200, { round: RONDA, randomness: RANDOMNESS, signature: FIRMA });
    vi.stubGlobal('fetch', fetch);

    const resultado = await consultarDrand(URL_RONDA, RONDA, RANDOMNESS, FIRMA);

    expect(resultado).toBe('coincide');
    expect(fetch).toHaveBeenCalledWith(URL_RONDA);
  });

  test.each([
    ['otra ronda', { round: 1001, randomness: RANDOMNESS, signature: FIRMA }],
    ['otra semilla', { round: RONDA, randomness: '0'.repeat(64), signature: FIRMA }],
    ['otra firma', { round: RONDA, randomness: RANDOMNESS, signature: 'ab' }],
  ])('difiere si drand devuelve %s', async (_caso, pulso) => {
    vi.stubGlobal('fetch', responde(200, pulso));

    const resultado = await consultarDrand(URL_RONDA, RONDA, RANDOMNESS, FIRMA);

    expect(resultado).toBe('difiere');
  });

  test('sin respuesta si drand contesta con error', async () => {
    vi.stubGlobal('fetch', responde(404));

    const resultado = await consultarDrand(URL_RONDA, RONDA, RANDOMNESS, FIRMA);

    expect(resultado).toBe('sin-respuesta');
  });

  test('sin respuesta si no hay conexión', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));

    const resultado = await consultarDrand(URL_RONDA, RONDA, RANDOMNESS, FIRMA);

    expect(resultado).toBe('sin-respuesta');
  });
});
