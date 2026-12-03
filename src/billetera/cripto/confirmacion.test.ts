import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { billeteraApi, type MovimientoBilletera, type RetiroCripto } from '../../api/billeteraApi';
import { ApiError } from '../../api/httpClient';
import {
  CargaDemorada,
  confirmarHastaAcreditar,
  confirmarHastaCobrar,
  EsperaCancelada,
} from './confirmacion';

// Solo se reemplaza la llamada al back; lo que se prueba es la espera entre intentos.
const MOVIMIENTO = { id: 7, tipo: 'CARGA', monto: 10000 } as MovimientoBilletera;
const RETIRO: RetiroCripto = {
  referencia: '0xaa',
  contrato: '0xbb',
  chainId: 84532,
  destino: '0x1234567890abcdef1234567890abcdef12345678',
  montoPesos: 5000,
  montoWei: '50000000000000',
  vence: 1796229720,
  venceEn: '2026-12-02T16:42:00Z',
  firma: '0xff',
  estado: 'COBRADO',
};
const pendiente = () =>
  new ApiError('pendiente', 409, { status: 409, codigo: 'TRANSACCION_PENDIENTE' });

describe('la espera de la acreditación de una carga con cripto (HU-609)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  test('si el back la acredita al primer intento, devuelve el movimiento sin esperar', async () => {
    const confirmar = vi.spyOn(billeteraApi, 'confirmarCargaCripto').mockResolvedValue(MOVIMIENTO);

    const movimiento = await confirmarHastaAcreditar('0xaa', '0xcafe');

    expect(movimiento).toBe(MOVIMIENTO);
    expect(confirmar).toHaveBeenCalledExactlyOnceWith('0xaa', '0xcafe');
  });

  test.each([
    ['la transacción todavía no tiene las confirmaciones', pendiente()],
    [
      'el nodo del back todavía no la ve',
      new ApiError('inexistente', 409, { status: 409, codigo: 'TRANSACCION_INEXISTENTE' }),
    ],
    ['el nodo no respondió', new ApiError('sin nodo', 503)],
  ])('si %s, vuelve a pedirla a los 3 s', async (_caso, error) => {
    const confirmar = vi
      .spyOn(billeteraApi, 'confirmarCargaCripto')
      .mockRejectedValueOnce(error)
      .mockResolvedValueOnce(MOVIMIENTO);

    const espera = confirmarHastaAcreditar('0xaa', '0xcafe');
    await vi.advanceTimersByTimeAsync(2_999);
    const intentosAntes = confirmar.mock.calls.length;
    await vi.advanceTimersByTimeAsync(1);

    await expect(espera).resolves.toBe(MOVIMIENTO);
    expect(intentosAntes).toBe(1);
    expect(confirmar).toHaveBeenCalledTimes(2);
  });

  test('cualquier otro error del back es definitivo y no se reintenta', async () => {
    const rechazo = new ApiError('rechazada', 422, { status: 422, codigo: 'MONTO_NO_COINCIDE' });
    const confirmar = vi.spyOn(billeteraApi, 'confirmarCargaCripto').mockRejectedValue(rechazo);

    const espera = confirmarHastaAcreditar('0xaa', '0xcafe');

    await expect(espera).rejects.toBe(rechazo);
    expect(confirmar).toHaveBeenCalledTimes(1);
  });

  test('un error que no es del back (sin conexión) tampoco se reintenta', async () => {
    const sinConexion = new TypeError('Failed to fetch');
    vi.spyOn(billeteraApi, 'confirmarCargaCripto').mockRejectedValue(sinConexion);

    const espera = confirmarHastaAcreditar('0xaa', '0xcafe');

    await expect(espera).rejects.toBe(sinConexion);
  });

  test('a los 2 minutos sin confirmarse queda demorada: 41 intentos, de 0 a 120 s cada 3 s', async () => {
    const confirmar = vi.spyOn(billeteraApi, 'confirmarCargaCripto').mockRejectedValue(pendiente());

    const espera = confirmarHastaAcreditar('0xaa', '0xcafe');
    const resultado = expect(espera).rejects.toBeInstanceOf(CargaDemorada);
    await vi.advanceTimersByTimeAsync(120_000);

    await resultado;
    expect(confirmar).toHaveBeenCalledTimes(41);
  });

  test('si se cierra el modal mientras espera, deja de pedirla', async () => {
    const confirmar = vi.spyOn(billeteraApi, 'confirmarCargaCripto').mockRejectedValue(pendiente());
    const control = new AbortController();

    const espera = confirmarHastaAcreditar('0xaa', '0xcafe', control.signal);
    const resultado = expect(espera).rejects.toBeInstanceOf(EsperaCancelada);
    await vi.advanceTimersByTimeAsync(1_000);
    control.abort();
    await vi.advanceTimersByTimeAsync(10_000);

    await resultado;
    expect(confirmar).toHaveBeenCalledTimes(1);
  });

  test('con la señal ya abortada no la pide', async () => {
    const confirmar = vi.spyOn(billeteraApi, 'confirmarCargaCripto').mockResolvedValue(MOVIMIENTO);
    const control = new AbortController();
    control.abort();

    const espera = confirmarHastaAcreditar('0xaa', '0xcafe', control.signal);

    await expect(espera).rejects.toBeInstanceOf(EsperaCancelada);
    expect(confirmar).not.toHaveBeenCalled();
  });
});

describe('la espera del cobro de un retiro (HU-610)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  test('reintenta igual que la carga y devuelve el retiro cobrado', async () => {
    const confirmar = vi
      .spyOn(billeteraApi, 'confirmarRetiroCripto')
      .mockRejectedValueOnce(pendiente())
      .mockResolvedValueOnce(RETIRO);

    const espera = confirmarHastaCobrar('0xaa', '0xcafe');
    await vi.advanceTimersByTimeAsync(3_000);

    await expect(espera).resolves.toBe(RETIRO);
    expect(confirmar).toHaveBeenCalledWith('0xaa', '0xcafe');
    expect(confirmar).toHaveBeenCalledTimes(2);
  });
});
