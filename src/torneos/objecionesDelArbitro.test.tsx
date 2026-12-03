import { act, screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { Notificacion } from '../api/notificacionApi';
import { MiDesignacion } from '../api/torneoApi';
import { server } from '../mocks/server';
import { accion } from '../notificaciones/formato';
import { websocketService } from '../realtime/websocketService';
import { esperarSuscripcionANotificaciones } from '../test/tiempoReal';
import { renderRuta } from '../test/renderRuta';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8080/api/v1';

const designacion = (objecionesPendientes: number): MiDesignacion => ({
  torneoId: 9,
  torneo: 'Copa Primavera',
  slug: 'copa-primavera',
  disciplina: 'Tenis',
  estadoTorneo: 'EN_CURSO',
  fechaInicio: '2026-11-20T18:00:00Z',
  fechaFin: '2026-11-22T18:00:00Z',
  organizador: 'Paula Herrera',
  estado: 'ACEPTADO',
  permisos: ['CARGAR_RESULTADOS', 'RESOLVER_OBJECIONES'],
  designadoEn: '2026-11-04T12:00:00Z',
  respondidoEn: '2026-11-04T13:00:00Z',
  motivoRechazo: null,
  honorario: null,
  objecionesPendientes,
});

/** Lo que devuelve GET /designaciones/mias: se puede cambiar para simular una objeción nueva. */
const conObjeciones = (objeciones: number) => {
  const back = { objeciones };
  server.use(
    http.get(`${API_URL}/designaciones/mias`, () =>
      HttpResponse.json([designacion(back.objeciones)])
    )
  );
  return back;
};

const objetado = (): Notificacion => ({
  id: 77,
  tipo: 'RESULTADO_OBJETADO',
  titulo: 'Objetaron Sofía Giménez vs Valentina Luna en Copa Primavera',
  cuerpo: 'Objetaron el resultado de Grupo A · Fecha 3. Motivo: Terminó 1-2.',
  enlace: '/torneos/9/objeciones',
  datos: { torneoId: 9, partidoId: 8 },
  leidaEn: null,
  creadaEn: new Date().toISOString(),
});

const escudo = () => screen.getByRole('link', { name: /^Designaciones: / });

describe('PICA-491: el árbitro llega a las objeciones en un click', () => {
  it('Mis designaciones dice cuántas objeciones hay y lleva directo a resolverlas', async () => {
    conObjeciones(1);
    await renderRuta('/mis-designaciones');

    expect(await screen.findByText('1 objeción por resolver')).toBeVisible();
    expect(screen.getByRole('link', { name: 'Resolver objeciones' })).toHaveAttribute(
      'href',
      '/torneos/9/objeciones'
    );
  });

  it('sin objeciones, ni el aviso ni el botón', async () => {
    conObjeciones(0);
    await renderRuta('/mis-designaciones');

    expect(await screen.findByRole('link', { name: 'Ver designación' })).toBeVisible();
    expect(screen.queryByText(/objeci(ón|ones) por resolver/)).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Resolver objeciones' })).not.toBeInTheDocument();
  });

  it('el contador del menú suma las objeciones por resolver', async () => {
    conObjeciones(2);
    await renderRuta('/mi-perfil');

    await waitFor(() =>
      expect(escudo()).toHaveAccessibleName(
        'Designaciones: 0 sin responder y 2 objeciones por resolver'
      )
    );
    expect(within(escudo()).getByText('2')).toBeInTheDocument();
  });

  it('cuando llega la objeción en vivo, el contador y Mis designaciones cambian sin recargar', async () => {
    const back = conObjeciones(0);
    await renderRuta('/mis-designaciones');
    await screen.findByRole('link', { name: 'Ver designación' });
    await waitFor(() => expect(escudo()).toHaveAccessibleName('Designaciones: 0 sin responder'));

    back.objeciones = 1;
    await esperarSuscripcionANotificaciones();
    act(() => websocketService.mockEmitNotificacion(objetado()));

    expect(await screen.findByText('1 objeción por resolver')).toBeVisible();
    await waitFor(() =>
      expect(escudo()).toHaveAccessibleName(
        'Designaciones: 0 sin responder y 1 objeción por resolver'
      )
    );
    expect(await screen.findByRole('status', { name: 'Nueva notificación' })).toHaveTextContent(
      'Objetaron Sofía Giménez vs Valentina Luna'
    );
  });

  it('la notificación invita a resolverla', () => {
    expect(accion(objetado())).toBe('Resolver la objeción');
  });
});
