import { screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { ArbitroDetalle } from '../api/torneoApi';
import { prepararTorneoACancelar, TORNEO_A_CANCELAR } from '../mocks/cancelacionHandlers';
import { server } from '../mocks/server';
import { mockEmitTorneoEvent } from '../realtime/websocketService';
import { esperarSuscripcionAlTorneo } from '../test/tiempoReal';
import { renderRuta } from '../test/renderRuta';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8080/api/v1';

const martin = (cambios: Partial<ArbitroDetalle> = {}): ArbitroDetalle => ({
  usuarioId: 11,
  username: 'martin.quiroga',
  nombres: 'Martín',
  apellidos: 'Quiroga',
  estado: 'PENDIENTE',
  permisos: ['CARGAR_RESULTADOS', 'RESOLVER_OBJECIONES'],
  designadoEn: '2026-12-02T16:15:56Z',
  respondidoEn: null,
  motivoRechazo: null,
  identidadVerificada: true,
  ...cambios,
});

/** La consola del torneo con la inscripción cerrada y sin sortear; los árbitros, los que diga {@code designados}. */
const consolaCon = (designados: ArbitroDetalle[] | 'error') => {
  const back = { designados };
  prepararTorneoACancelar('INSCRIPCION_CERRADA');
  server.use(
    http.get(`${API_URL}/torneos/opciones`, () => HttpResponse.json({ checkinDuracionMaxMin: 60 })),
    http.get(`${API_URL}/rifas/mis-rifas`, () =>
      HttpResponse.json({
        content: [],
        page: { size: 100, number: 0, totalElements: 0, totalPages: 0 },
      })
    ),
    http.get(`${API_URL}/torneos/${TORNEO_A_CANCELAR}/gastos`, () => HttpResponse.json([])),
    http.get(`${API_URL}/torneos/${TORNEO_A_CANCELAR}/arbitros`, () =>
      back.designados === 'error'
        ? HttpResponse.json({ status: 500, codigo: 'ERROR_INTERNO' }, { status: 500 })
        : HttpResponse.json(back.designados)
    )
  );
  renderRuta(`/torneos/${TORNEO_A_CANCELAR}/consola`, { usuario: 'organizador' });
  return back;
};

const sortear = () => screen.findByRole('button', { name: 'Generar bracket aleatorio' });

describe('PICA-490: la consola dice si el árbitro aceptó la designación', () => {
  it('Con el árbitro pendiente lo dice y no deja sortear', async () => {
    consolaCon([martin()]);

    const lista = await screen.findByRole('list', { name: 'Árbitros del torneo' });
    expect(lista).toHaveTextContent('Martín Quiroga');
    expect(lista).toHaveTextContent('Pendiente de aceptación');
    expect(await sortear()).toBeDisabled();
    expect(
      screen.getByText(
        'Hace falta que un árbitro acepte la designación: Martín Quiroga todavía no respondió.'
      )
    ).toBeVisible();
  });

  it('Cuando el árbitro acepta, cambia sola y deja sortear', async () => {
    const back = consolaCon([martin()]);
    expect(await sortear()).toBeDisabled();

    back.designados = [martin({ estado: 'ACEPTADO', respondidoEn: '2026-12-03T17:05:00Z' })];
    await esperarSuscripcionAlTorneo(TORNEO_A_CANCELAR);
    mockEmitTorneoEvent(TORNEO_A_CANCELAR, {
      tipo: 'DESIGNACION_RESPONDIDA',
      torneoId: TORNEO_A_CANCELAR,
      estado: 'INSCRIPCION_CERRADA',
    });

    await waitFor(() =>
      expect(screen.getByRole('list', { name: 'Árbitros del torneo' })).toHaveTextContent('Aceptó')
    );
    expect(await sortear()).toBeEnabled();
    expect(screen.queryByText(/Hace falta que un árbitro acepte/)).not.toBeInTheDocument();
  });

  it('Si rechazó, muestra el motivo y el link para designar otro', async () => {
    consolaCon([martin({ estado: 'RECHAZADO', motivoRechazo: 'Viajo ese fin de semana' })]);

    const lista = await screen.findByRole('list', { name: 'Árbitros del torneo' });
    expect(lista).toHaveTextContent('Rechazó');
    expect(lista).toHaveTextContent('«Viajo ese fin de semana»');
    expect(screen.getByRole('link', { name: 'Designar otro árbitro' })).toHaveAttribute(
      'href',
      `/torneos/${TORNEO_A_CANCELAR}/editar?paso=2`
    );
    expect(await sortear()).toBeDisabled();
    expect(
      screen.getByText('Hace falta un árbitro que acepte la designación: designá uno en el paso 2.')
    ).toBeVisible();
  });

  it('Sin árbitros designados, lo dice con el link al paso 2', async () => {
    consolaCon([]);

    expect(await screen.findByText(/todavía no designaste ninguno/)).toBeVisible();
    expect(screen.getByRole('link', { name: 'Designar uno' })).toHaveAttribute(
      'href',
      `/torneos/${TORNEO_A_CANCELAR}/editar?paso=2`
    );
    expect(await sortear()).toBeDisabled();
  });

  it('Con uno que aceptó y otro pendiente se puede sortear', async () => {
    consolaCon([
      martin({ estado: 'ACEPTADO', respondidoEn: '2026-12-03T17:05:00Z' }),
      martin({ usuarioId: 12, nombres: 'Raúl', apellidos: 'Acosta' }),
    ]);

    const lista = await screen.findByRole('list', { name: 'Árbitros del torneo' });
    expect(lista).toHaveTextContent('Raúl Acosta');
    expect(await sortear()).toBeEnabled();
  });

  it('Si no se pueden traer los árbitros, el botón queda como antes: decide el back', async () => {
    consolaCon('error');

    expect(await sortear()).toBeEnabled();
    expect(screen.queryByRole('list', { name: 'Árbitros del torneo' })).not.toBeInTheDocument();
  });
});
