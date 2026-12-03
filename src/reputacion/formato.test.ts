import { describe, expect, test } from 'vitest';
import { nombreCompleto } from './formato';

describe('el nombre de un usuario', () => {
  test('van los nombres y después los apellidos', () => {
    const usuario = { id: 9, username: 'juanp', nombres: 'Juan Martín', apellidos: 'Pérez Gómez' };

    const nombre = nombreCompleto(usuario);

    expect(nombre).toBe('Juan Martín Pérez Gómez');
  });
});
