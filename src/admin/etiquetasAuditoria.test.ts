import { describe, expect, test } from 'vitest';
import { EntidadAuditoria, RegistroAuditoria } from '../api/auditoriaApi';
import { entidad, quien } from './etiquetasAuditoria';

const registro = (cambios: Partial<RegistroAuditoria>): RegistroAuditoria => ({
  id: 1,
  fecha: '2026-12-03T15:00:00Z',
  usuarioId: null,
  username: null,
  accion: 'ALTA',
  entidad: null,
  entidadId: null,
  descripcion: null,
  ip: null,
  detalle: null,
  ...cambios,
});

describe('la entidad de una fila del libro de auditoría (HU-704)', () => {
  test('el nombre de la entidad y su id', () => {
    const texto = entidad(registro({ entidad: 'CARGA_CRIPTO', entidadId: '12' }));

    expect(texto).toBe('Carga con cripto 12');
  });

  test('sin id, solo el nombre', () => {
    const texto = entidad(registro({ entidad: 'TORNEO' }));

    expect(texto).toBe('Torneo');
  });

  test('una entidad nueva que el front no conoce se muestra con su código', () => {
    const texto = entidad(registro({ entidad: 'PRONOSTICO' as EntidadAuditoria, entidadId: '3' }));

    expect(texto).toBe('PRONOSTICO 3');
  });

  test('sin entidad, un guion', () => {
    const texto = entidad(registro({}));

    expect(texto).toBe('-');
  });
});

describe('quién hizo lo de una fila del libro de auditoría', () => {
  test('el usuario, con arroba', () => {
    const texto = quien(registro({ username: 'juanp', accion: 'LOGIN' }));

    expect(texto).toBe('@juanp');
  });

  test('un login fallido con un usuario que no existe muestra lo que se escribió', () => {
    const fila = registro({
      accion: 'LOGIN_FALLIDO',
      detalle: { identificador: 'fulano@mail.com' },
    });

    const texto = quien(fila);

    expect(texto).toBe('fulano@mail.com (no existe)');
  });

  test.each([
    ['lo que hace el sistema', registro({ accion: 'LIQUIDACION' })],
    ['un login fallido sin lo que se escribió', registro({ accion: 'LOGIN_FALLIDO' })],
    [
      'otra acción con un identificador en el detalle',
      registro({ accion: 'BLOQUEO', detalle: { identificador: 'fulano@mail.com' } }),
    ],
  ])('%s no tiene a quién', (_caso, fila) => {
    const texto = quien(fila);

    expect(texto).toBeNull();
  });
});
