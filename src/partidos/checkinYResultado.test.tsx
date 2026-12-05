import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CheckinPartido, PartidoDetalle } from '../api/partidoApi';
import { server } from '../mocks/server';
import { UseTorneoRealtimeOptions } from '../realtime/useTorneoRealtime';
import { PartidoPage } from './pages/PartidoPage';

// lo que la página le pide al tiempo real, para mandarle un mensaje del torneo
const realtime: { opciones?: UseTorneoRealtimeOptions } = {};
vi.mock('../realtime/useTorneoRealtime', () => ({
  useTorneoRealtime: (_id: number, opciones: UseTorneoRealtimeOptions) => {
    realtime.opciones = opciones;
  },
}));

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8080/api/v1';

const partido = (cambios: Partial<PartidoDetalle> = {}): PartidoDetalle => ({
  id: 40,
  torneoId: 7,
  torneo: 'Apertura F5',
  torneoSlug: 'apertura-f5',
  ronda: 1,
  nombreRonda: 'Semifinal',
  fase: 'ELIMINACION',
  posicion: 1,
  estado: 'CHECK_IN',
  bye: false,
  local: { inscripcionId: 1, nombre: 'Juan Pérez', puntaje: null, penales: null, ganador: null },
  visitante: { inscripcionId: 2, nombre: 'Los Rudos', puntaje: null, penales: null, ganador: null },
  cancha: null,
  fechaProgramada: '2026-12-05T20:00:00Z',
  arbitro: null,
  cargadoPor: null,
  resultadoCargadoEn: null,
  objecionVenceEn: null,
  miLado: 'VISITANTE',
  objecion: null,
  puedoResolver: false,
  puedoSancionar: false,
  ...cambios,
});

const checkin = (conVentana: boolean): CheckinPartido => ({
  ventana: conVentana ? { abreEn: '2026-12-05T19:30:00Z', cierraEn: '2026-12-05T19:45:00Z' } : null,
  estadoVentana: conVentana ? 'CERRADA' : 'SIN_VENTANA',
  local: { nombre: 'Juan Pérez', checkinEn: '2026-12-05T19:31:00Z' },
  visitante: { nombre: 'Los Rudos', checkinEn: null },
  miLado: 'VISITANTE',
});

/** La ficha del partido; el GET responde lo que haya en `actual` en ese momento. */
const ficha = (inicial: PartidoDetalle, conVentana = true) => {
  const actual = { partido: inicial };
  server.use(
    http.get(`${API_URL}/partidos/40`, () => HttpResponse.json(actual.partido)),
    http.get(`${API_URL}/partidos/40/evidencias`, () => HttpResponse.json([])),
    http.get(`${API_URL}/partidos/40/checkin`, () => HttpResponse.json(checkin(conVentana)))
  );
  render(
    <MemoryRouter initialEntries={['/partidos/40']}>
      <Routes>
        <Route path="/partidos/:id" element={<PartidoPage />} />
      </Routes>
    </MemoryRouter>
  );
  return actual;
};

const cargado = partido({
  estado: 'RESULTADO_CARGADO',
  local: { inscripcionId: 1, nombre: 'Juan Pérez', puntaje: 2, penales: null, ganador: true },
  visitante: { inscripcionId: 2, nombre: 'Los Rudos', puntaje: 1, penales: null, ganador: false },
  cargadoPor: 'LOCAL',
  resultadoCargadoEn: '2026-12-05T20:05:00Z',
  objecionVenceEn: '2099-12-05T20:20:00Z',
});

afterEach(() => {
  realtime.opciones = undefined;
});

describe('PICA-551: check-in, resultado en vivo y objeción', () => {
  it('con check-in, el resultado se carga recién con los dos presentes', async () => {
    const actual = ficha(partido());

    expect(
      await screen.findByText(/Cuando los dos confirmen la presencia en el check-in/)
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Confirmar y enviar resultado' })
    ).not.toBeInTheDocument();

    // el rival confirmó: llega por tiempo real y el partido pasa a EN_JUEGO
    actual.partido = partido({ estado: 'EN_JUEGO' });
    act(() => realtime.opciones?.onActualizar?.({ tipo: 'CHECKIN_HECHO', torneoId: 7 }));

    expect(
      await screen.findByRole('button', { name: 'Confirmar y enviar resultado' })
    ).toBeInTheDocument();
  });

  it('sin ventana de check-in se carga como antes', async () => {
    ficha(partido({ estado: 'PROGRAMADO', fechaProgramada: null }), false);

    expect(
      await screen.findByRole('button', { name: 'Confirmar y enviar resultado' })
    ).toBeInTheDocument();
  });

  it('cuando el rival carga el resultado, aparece para aceptarlo sin recargar', async () => {
    const actual = ficha(partido({ estado: 'EN_JUEGO' }));
    await screen.findByRole('button', { name: 'Confirmar y enviar resultado' });

    actual.partido = cargado;
    act(() => realtime.opciones?.onActualizar?.({ tipo: 'RESULTADO_CARGADO', torneoId: 7 }));

    expect(
      await screen.findByRole('button', { name: 'Aceptar marcador y cerrar cruce' })
    ).toBeInTheDocument();
  });

  it('no se objeta con el mismo resultado que se cargó', async () => {
    const objetar = vi.fn();
    server.use(
      http.post(`${API_URL}/partidos/40/objecion`, () => {
        objetar();
        return HttpResponse.json(cargado);
      })
    );
    ficha(cargado);
    const user = userEvent.setup();
    await screen.findByText('¿El resultado no coincide?');
    await waitFor(() => expect(screen.getAllByLabelText('Juan Pérez')).toHaveLength(1));

    await user.type(screen.getByLabelText('Juan Pérez'), '2');
    await user.type(screen.getByLabelText('Los Rudos'), '1');
    await user.type(screen.getByLabelText('Motivo'), 'No fue así');
    await user.click(screen.getByRole('button', { name: /Objetar/ }));

    expect(
      await screen.findByText('Es el mismo resultado que cargó el rival: si coincide, aceptalo.')
    ).toBeInTheDocument();
    expect(objetar).not.toHaveBeenCalled();
  });
});
