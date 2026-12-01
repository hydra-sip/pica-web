import { describe, expect, it } from 'vitest';
import { avisoDeNumerosTomados } from './formato';

describe('avisoDeNumerosTomados', () => {
  it('con un número lleva el artículo y pide elegir otro', () => {
    expect(avisoDeNumerosTomados([7])).toBe('Alguien eligió antes el 7: elegí otro.');
  });

  it('con varios los enumera con «y»', () => {
    expect(avisoDeNumerosTomados([7, 12])).toBe(
      'Alguien eligió antes los números 7 y 12: elegí otros.'
    );
    expect(avisoDeNumerosTomados([3, 7, 12])).toBe(
      'Alguien eligió antes los números 3, 7 y 12: elegí otros.'
    );
  });

  it('si el back no dijo cuáles, avisa igual', () => {
    expect(avisoDeNumerosTomados([])).toBe(
      'Alguien eligió antes alguno de esos números: elegí otros.'
    );
  });
});
