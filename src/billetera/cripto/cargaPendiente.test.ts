import { afterEach, describe, expect, test, vi } from 'vitest';
import {
  borrarCargaPendiente,
  guardarCargaPendiente,
  leerCargasPendientes,
} from './cargaPendiente';

// El setup de las pruebas vacía el localStorage de jsdom después de cada una.
const UNA = { referencia: '0xaa', hash: '0x01', montoPesos: 10000 };
const OTRA = { referencia: '0xbb', hash: '0x02', montoPesos: 5000 };

describe('las cargas pagadas que el back todavía no acreditó', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  test('sin nada guardado no hay cargas para retomar', () => {
    const cargas = leerCargasPendientes(7);

    expect(cargas).toEqual([]);
  });

  test('se guardan por usuario: las de uno no las ve otro', () => {
    guardarCargaPendiente(7, UNA);

    const delMismo = leerCargasPendientes(7);
    const deOtro = leerCargasPendientes(8);

    expect(delMismo).toEqual([UNA]);
    expect(deOtro).toEqual([]);
    expect(localStorage.getItem('pica.cargaCripto.7')).toBe(JSON.stringify([UNA]));
  });

  test('guardar la misma referencia la reemplaza al final, sin duplicarla', () => {
    guardarCargaPendiente(7, UNA);
    guardarCargaPendiente(7, OTRA);
    const conOtroHash = { ...UNA, hash: '0x03' };

    guardarCargaPendiente(7, conOtroHash);

    expect(leerCargasPendientes(7)).toEqual([OTRA, conOtroHash]);
  });

  test('borrar una deja las demás', () => {
    guardarCargaPendiente(7, UNA);
    guardarCargaPendiente(7, OTRA);

    borrarCargaPendiente(7, '0xaa');

    expect(leerCargasPendientes(7)).toEqual([OTRA]);
  });

  test('borrar la última saca la clave del almacenamiento', () => {
    guardarCargaPendiente(7, UNA);

    borrarCargaPendiente(7, '0xaa');

    expect(localStorage.getItem('pica.cargaCripto.7')).toBeNull();
  });

  test.each([
    ['un JSON roto', '[{"referencia"'],
    ['algo que no es una lista', '{"referencia":"0xaa"}'],
  ])('con %s guardado no hay cargas para retomar', (_caso, guardado) => {
    localStorage.setItem('pica.cargaCripto.7', guardado);

    const cargas = leerCargasPendientes(7);

    expect(cargas).toEqual([]);
  });

  test('sin almacenamiento (navegación privada) guardar no rompe', () => {
    const setItem = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('Sin lugar', 'QuotaExceededError');
    });

    const guardar = () => guardarCargaPendiente(7, UNA);

    expect(guardar).not.toThrow();
    expect(setItem).toHaveBeenCalledTimes(1);
  });
});
