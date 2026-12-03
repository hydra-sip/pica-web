import { describe, expect, test } from 'vitest';
import type { RetiroCripto } from '../../api/billeteraApi';
import {
  ESTADO_INICIAL_RETIRO,
  EstadoRetiro,
  horaDeVencimiento,
  retiroCriptoReducer,
  validarMontoRetiro,
  walletCorta,
  type ErrorRetiro,
} from './retiroCripto';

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
  estado: 'PENDIENTE',
};
const HASH = '0xcafe' as const;
const REVERTIDA: ErrorRetiro = { tipo: 'revertida', mensaje: 'La pasarela no tiene fondos.' };

const LISTO: EstadoRetiro = { fase: 'listoParaCobrar', retiro: RETIRO };
const FIRMANDO: EstadoRetiro = { fase: 'firmando', retiro: RETIRO };
const CONFIRMANDO: EstadoRetiro = { fase: 'confirmando', retiro: RETIRO, hash: HASH };

describe('la máquina de estados de un retiro a la wallet (HU-610)', () => {
  test('un monto inválido o un fallo al pedirlo vuelven al inicio con el mensaje', () => {
    const montoInvalido = retiroCriptoReducer(LISTO, { tipo: 'montoInvalido', mensaje: 'Monto' });
    const falloAlPedir = retiroCriptoReducer(
      { fase: 'pidiendo' },
      {
        tipo: 'falloAlPedir',
        mensaje: 'Sin saldo',
      }
    );

    expect(montoInvalido).toEqual({ fase: 'inicial', error: 'Monto' });
    expect(falloAlPedir).toEqual({ fase: 'inicial', error: 'Sin saldo' });
  });

  test('al pedirlo se espera el permiso y, cuando llega, queda listo para cobrar', () => {
    const pidiendo = retiroCriptoReducer(ESTADO_INICIAL_RETIRO, { tipo: 'pedir' });
    const listo = retiroCriptoReducer(pidiendo, { tipo: 'listo', retiro: RETIRO });

    expect(pidiendo).toEqual({ fase: 'pidiendo' });
    expect(listo).toEqual(LISTO);
  });

  test('después de un cobro revertido se puede volver a firmar: el permiso sigue valiendo', () => {
    const revertido: EstadoRetiro = { fase: 'error', retiro: RETIRO, hash: HASH, error: REVERTIDA };

    const estado = retiroCriptoReducer(revertido, { tipo: 'firmar' });

    expect(estado).toEqual(FIRMANDO);
  });

  test('sin el permiso no hay nada que firmar', () => {
    const pidiendo: EstadoRetiro = { fase: 'pidiendo' };

    const estado = retiroCriptoReducer(pidiendo, { tipo: 'firmar' });

    expect(estado).toBe(pidiendo);
  });

  test('enviada la transacción, se confirma con su hash', () => {
    const estado = retiroCriptoReducer(FIRMANDO, { tipo: 'enviada', hash: HASH });

    expect(estado).toEqual(CONFIRMANDO);
  });

  test('confirmando puede pasar a demorado y, al reintentar, volver a confirmando', () => {
    const demorado = retiroCriptoReducer(CONFIRMANDO, { tipo: 'demorado' });
    const reintento = retiroCriptoReducer(demorado, { tipo: 'reintentar' });

    expect(demorado).toEqual({ fase: 'demorado', retiro: RETIRO, hash: HASH });
    expect(reintento).toEqual(CONFIRMANDO);
  });

  test('sin hash no hay nada que esperar', () => {
    const estado = retiroCriptoReducer(FIRMANDO, { tipo: 'demorado' });

    expect(estado).toBe(FIRMANDO);
  });

  test('cobrado conserva el retiro y el hash; sin hash no cambia nada', () => {
    const cobrado = retiroCriptoReducer(CONFIRMANDO, { tipo: 'cobrado' });
    const sinHash = retiroCriptoReducer(LISTO, { tipo: 'cobrado' });

    expect(cobrado).toEqual({ fase: 'cobrado', retiro: RETIRO, hash: HASH });
    expect(sinHash).toBe(LISTO);
  });

  test('un fallo conserva el hash si ya lo había; sin retiro no cambia nada', () => {
    const conHash = retiroCriptoReducer(CONFIRMANDO, { tipo: 'fallo', error: REVERTIDA });
    const sinRetiro = retiroCriptoReducer(ESTADO_INICIAL_RETIRO, {
      tipo: 'fallo',
      error: REVERTIDA,
    });

    expect(conHash).toEqual({ fase: 'error', retiro: RETIRO, hash: HASH, error: REVERTIDA });
    expect(sinRetiro).toBe(ESTADO_INICIAL_RETIRO);
  });
});

describe('el monto del retiro', () => {
  const LIMITES = { minimo: 1000, maximo: 500000 };

  test('valida primero como una carga', () => {
    const resultado = validarMontoRetiro('10,555', LIMITES, 20000);

    expect(resultado).toEqual({ error: 'El monto debe tener como máximo 2 decimales' });
  });

  // Intl separa el signo $ del número con un espacio duro (U+00A0)
  test.each([
    ['999,99', 20000, 'El mínimo para retirar es $\u00a01.000,00.'],
    ['500000,01', 600000, 'El máximo para retirar es $\u00a0500.000,00.'],
    ['20000,01', 20000, 'El monto supera tu saldo disponible.'],
  ])('"%s" con %d de saldo → %s', (texto, saldo, error) => {
    const resultado = validarMontoRetiro(texto, LIMITES, saldo);

    expect(resultado).toEqual({ error });
  });

  test.each([
    ['1000', 20000, 1000],
    ['20000', 20000, 20000],
  ])('"%s" con %d de saldo entra justo', (texto, saldo, monto) => {
    const resultado = validarMontoRetiro(texto, LIMITES, saldo);

    expect(resultado).toEqual({ monto });
  });
});

describe('textos del retiro', () => {
  test('la wallet se acorta a los primeros 6 y los últimos 4', () => {
    const corta = walletCorta('0x1234567890abcdef1234567890abcdef12345678');

    expect(corta).toBe('0x1234…5678');
  });

  test.each([
    // 2026-12-02T16:42:00Z
    [1796229720, '13:42'],
    // 2026-12-03T03:05:00Z: medianoche pasada en la Argentina, en 24 h
    [1796267100, '00:05'],
  ])('vence a los %i s → %s en la Argentina', (vence, esperado) => {
    const hora = horaDeVencimiento(vence);

    expect(hora).toBe(esperado);
  });
});
