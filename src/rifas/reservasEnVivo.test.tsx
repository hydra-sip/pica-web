import { act, screen } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import { NumeroOcupado, RifaPublicaDetalle } from '../api/rifaApi';
import { UseRifaRealtimeOptions } from '../realtime/useRifaRealtime';
import { server } from '../mocks/server';
import { renderRuta } from '../test/renderRuta';

// PICA-553: las reservas y las cancelaciones de otros llegan en vivo a la grilla

// lo que la página le pide al tiempo real, para mandarle un mensaje de la rifa
const realtime: { opciones?: UseRifaRealtimeOptions } = {};
vi.mock('../realtime/useRifaRealtime', () => ({
  useRifaRealtime: (_id: number | null, opciones: UseRifaRealtimeOptions) => {
    realtime.opciones = opciones;
  },
}));

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8080/api/v1';

const enUnaSemana = () => new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

const rifa: RifaPublicaDetalle = {
  id: 300,
  titulo: 'Rifa del Club',
  descripcion: null,
  estado: 'EN_VENTA',
  torneo: null,
  pctDestinadoTorneo: 0,
  numeroDesde: 1,
  numeroHasta: 20,
  precioNumero: 500,
  pctGastosAdministrativos: 10,
  moneda: 'ARS',
  ventaDesde: '2026-10-01T10:00:00Z',
  ventaHasta: enUnaSemana(),
  fechaSorteo: enUnaSemana(),
  premios: [{ puesto: 1, pct: 100, descripcion: 'Una bici', numeroGanador: null }],
  reparto: { recaudado: 0, alPozoTorneo: 0, aPremios: 0 },
  listaHash: null,
  listaSelladaEn: null,
  compromisoHash: null,
  compromisoPublicadoEn: null,
  ventaSuspendida: false,
};

/** La rifa 300; la grilla responde lo que haya en `ocupados` en ese momento. Cuenta los pedidos de la rifa. */
const conRifa = (inicial: NumeroOcupado[] = []) => {
  const estado = { ocupados: inicial, pedidosDeLaRifa: 0 };
  server.use(
    http.get(`${API_URL}/rifas/publicas/300`, () => {
      estado.pedidosDeLaRifa += 1;
      return HttpResponse.json(rifa);
    }),
    http.get(`${API_URL}/rifas/publicas/300/numeros`, () => HttpResponse.json(estado.ocupados))
  );
  return estado;
};

describe('PICA-553: reservas de la rifa en vivo', () => {
  it('si otro reserva un número elegido, sale de la selección con un aviso', async () => {
    const estado = conRifa();
    const { user } = await renderRuta('/rifas/300');
    await user.click(await screen.findByRole('button', { name: '7: disponible' }));

    estado.ocupados = [{ numero: 7, estado: 'RESERVADO' }];
    act(() =>
      realtime.opciones?.onActualizar?.({ tipo: 'NUMEROS_RESERVADOS', rifaId: 300, numeros: [7] })
    );

    expect(await screen.findByText('Alguien eligió antes el 7: elegí otro.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '7: disponible' })).not.toBeInTheDocument();
    // una reserva no cambia la rifa: solo se volvió a pedir la grilla
    expect(estado.pedidosDeLaRifa).toBe(1);
  });

  it('cuando otro cancela su reserva, el número vuelve a estar disponible', async () => {
    const estado = conRifa([{ numero: 7, estado: 'RESERVADO' }]);
    await renderRuta('/rifas/300');
    await screen.findByRole('button', { name: '8: disponible' });
    expect(screen.queryByRole('button', { name: '7: disponible' })).not.toBeInTheDocument();

    estado.ocupados = [];
    act(() =>
      realtime.opciones?.onActualizar?.({ tipo: 'RESERVA_CANCELADA', rifaId: 300, numeros: [] })
    );

    expect(await screen.findByRole('button', { name: '7: disponible' })).toBeInTheDocument();
  });
});
