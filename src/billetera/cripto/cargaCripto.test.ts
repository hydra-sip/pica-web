import { describe, expect, test } from 'vitest';
import type { CargaCripto, MovimientoBilletera } from '../../api/billeteraApi';
import {
  cargaCriptoReducer,
  ESTADO_INICIAL,
  EstadoCarga,
  eth,
  validarMonto,
  type ErrorCarga,
} from './cargaCripto';

const CARGA: CargaCripto = {
  referencia: '0xaa',
  contrato: '0xbb',
  chainId: 84532,
  montoWei: '100000000000000',
  montoPesos: 10000,
};
const HASH = '0xcafe' as const;
const MOVIMIENTO = { id: 1, tipo: 'CARGA', monto: 10000 } as MovimientoBilletera;
const RECHAZADA: ErrorCarga = { tipo: 'firmaRechazada', mensaje: 'Rechazaste la firma.' };

const LISTO: EstadoCarga = { fase: 'listoParaPagar', carga: CARGA };
const FIRMANDO: EstadoCarga = { fase: 'firmando', carga: CARGA };
const CONFIRMANDO: EstadoCarga = { fase: 'confirmando', carga: CARGA, hash: HASH };
const DEMORADA: EstadoCarga = { fase: 'demorada', carga: CARGA, hash: HASH };

describe('la máquina de estados de una carga con cripto (HU-609)', () => {
  test('un monto inválido o un fallo al iniciar vuelven al inicio con el mensaje', () => {
    const montoInvalido = cargaCriptoReducer(LISTO, { tipo: 'montoInvalido', mensaje: 'Monto' });
    const falloAlIniciar = cargaCriptoReducer(
      { fase: 'iniciando' },
      {
        tipo: 'falloAlIniciar',
        mensaje: 'Sin red',
      }
    );

    expect(montoInvalido).toEqual({ fase: 'inicial', error: 'Monto' });
    expect(falloAlIniciar).toEqual({ fase: 'inicial', error: 'Sin red' });
  });

  test('al iniciar se pide la referencia y, cuando llega, queda lista para pagar', () => {
    const iniciando = cargaCriptoReducer(ESTADO_INICIAL, { tipo: 'iniciar' });
    const lista = cargaCriptoReducer(iniciando, { tipo: 'iniciada', carga: CARGA });

    expect(iniciando).toEqual({ fase: 'iniciando' });
    expect(lista).toEqual(LISTO);
  });

  test('lista para pagar, se firma con la misma carga', () => {
    const estado = cargaCriptoReducer(LISTO, { tipo: 'firmar' });

    expect(estado).toEqual(FIRMANDO);
  });

  test('si la firma se rechazó, sin hash, se puede volver a pagar con la misma referencia', () => {
    const rechazada: EstadoCarga = { fase: 'error', carga: CARGA, error: RECHAZADA };

    const estado = cargaCriptoReducer(rechazada, { tipo: 'firmar' });

    expect(estado).toEqual(FIRMANDO);
  });

  test('con el hash ya no se vuelve a pagar: firmar no cambia nada', () => {
    const revertida: EstadoCarga = { fase: 'error', carga: CARGA, hash: HASH, error: RECHAZADA };

    const estado = cargaCriptoReducer(revertida, { tipo: 'firmar' });

    expect(estado).toBe(revertida);
  });

  test('sin carga no hay nada que firmar', () => {
    const estado = cargaCriptoReducer(ESTADO_INICIAL, { tipo: 'firmar' });

    expect(estado).toBe(ESTADO_INICIAL);
  });

  test('enviada la transacción, se confirma con su hash', () => {
    const estado = cargaCriptoReducer(FIRMANDO, { tipo: 'enviada', hash: HASH });

    expect(estado).toEqual(CONFIRMANDO);
  });

  test('confirmando puede pasar a demorada y, al reintentar, volver a confirmando', () => {
    const demorada = cargaCriptoReducer(CONFIRMANDO, { tipo: 'demorada' });
    const reintento = cargaCriptoReducer(demorada, { tipo: 'reintentar' });

    expect(demorada).toEqual(DEMORADA);
    expect(reintento).toEqual(CONFIRMANDO);
  });

  test('sin hash no hay nada que esperar ni reintentar', () => {
    const demorada = cargaCriptoReducer(FIRMANDO, { tipo: 'demorada' });
    const reintento = cargaCriptoReducer(FIRMANDO, { tipo: 'reintentar' });

    expect(demorada).toBe(FIRMANDO);
    expect(reintento).toBe(FIRMANDO);
  });

  test('acreditada guarda el movimiento con la carga y el hash', () => {
    const estado = cargaCriptoReducer(DEMORADA, { tipo: 'acreditada', movimiento: MOVIMIENTO });

    expect(estado).toEqual({
      fase: 'acreditado',
      carga: CARGA,
      hash: HASH,
      movimiento: MOVIMIENTO,
    });
  });

  test('sin hash no se puede acreditar', () => {
    const estado = cargaCriptoReducer(LISTO, { tipo: 'acreditada', movimiento: MOVIMIENTO });

    expect(estado).toBe(LISTO);
  });

  test('un fallo conserva el hash si ya lo había', () => {
    const antes = cargaCriptoReducer(FIRMANDO, { tipo: 'fallo', error: RECHAZADA });
    const despues = cargaCriptoReducer(CONFIRMANDO, { tipo: 'fallo', error: RECHAZADA });

    expect(antes).toEqual({ fase: 'error', carga: CARGA, hash: undefined, error: RECHAZADA });
    expect(despues).toEqual({ fase: 'error', carga: CARGA, hash: HASH, error: RECHAZADA });
  });

  test('un fallo sin carga no cambia nada', () => {
    const iniciando: EstadoCarga = { fase: 'iniciando' };

    const estado = cargaCriptoReducer(iniciando, { tipo: 'fallo', error: RECHAZADA });

    expect(estado).toBe(iniciando);
  });
});

describe('el monto de la carga, con las reglas de CargaRequest', () => {
  test.each([
    [' 1500,5 ', 1500.5],
    ['0,01', 0.01],
    ['1000000', 1000000],
  ])('"%s" → %d', (texto, monto) => {
    const resultado = validarMonto(texto);

    expect(resultado).toEqual({ monto });
  });

  test.each([
    ['-5', 'Ingresá un monto en pesos, por ejemplo 10000.'],
    ['1.000,50', 'Ingresá un monto en pesos, por ejemplo 10000.'],
    ['10,555', 'El monto debe tener como máximo 2 decimales'],
    ['0,00', 'El monto debe ser mayor a cero'],
    ['1000000,01', 'El monto no puede superar $1.000.000,00'],
  ])('"%s" → %s', (texto, error) => {
    const resultado = validarMonto(texto);

    expect(resultado).toEqual({ error });
  });
});

describe('los wei en ETH', () => {
  test.each([
    ['100000000000000', '0,0001'],
    [10n ** 18n, '1'],
  ])('%s wei → %s ETH, con coma y sin ceros de más', (wei, esperado) => {
    const texto = eth(wei);

    expect(texto).toBe(esperado);
  });
});
