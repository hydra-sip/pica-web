import { describe, expect, it } from 'vitest';
import { GRUPOS, NAVEGACION, porGrupo } from './navegacion';

const rutas = (grupos: ReturnType<typeof porGrupo>) =>
  grupos.map((g) => `${g.grupo ?? '-'}: ${g.items.map((i) => i.ruta).join(' ')}`);

describe('la sidebar por grupos', () => {
  it('junta los ítems del sitio en Descubrir, Mi actividad, Gestión y Cuenta', () => {
    expect(rutas(porGrupo('sitio', NAVEGACION.sitio))).toEqual([
      'Descubrir: / /pronosticos /rifas /verificacion',
      'Mi actividad: /billetera /mis-tickets /mis-inscripciones /notificaciones',
      'Gestión: /mis-torneos /mis-designaciones /mis-rifas',
      'Cuenta: /mi-perfil /admin /auth/login',
    ]);
  });

  it('sin sesión solo quedan los grupos con algo visible', () => {
    const sinSesion = NAVEGACION.sitio.filter(
      (i) => !i.soloConSesion && !i.permisos && !i.soloConDesignaciones
    );
    expect(rutas(porGrupo('sitio', sinSesion))).toEqual([
      'Descubrir: / /pronosticos /rifas /verificacion',
      'Cuenta: /auth/login',
    ]);
  });

  it('en el backoffice el Panel va arriba, sin título', () => {
    const grupos = porGrupo('admin', NAVEGACION.admin);
    expect(grupos[0]).toMatchObject({ grupo: null, items: [{ ruta: '/admin' }] });
    expect(grupos.slice(1).map((g) => g.grupo)).toEqual(GRUPOS.admin);
  });

  it('la barra de abajo del celular sigue con los mismos cinco primeros', () => {
    expect(NAVEGACION.sitio.slice(0, 5).map((i) => i.ruta)).toEqual([
      '/',
      '/pronosticos',
      '/rifas',
      '/billetera',
      '/mis-tickets',
    ]);
  });
});
