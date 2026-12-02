import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import { EvidenciaDetalle, FasePartido, PartidoDetalle } from '../../api/partidoApi';
import { server } from '../../mocks/server';
import { ResolverObjecion } from './ResolverObjecion';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8080/api/v1';

const evidencia: EvidenciaDetalle = {
  id: 3,
  lado: 'VISITANTE',
  equipo: 'Camila Rojas',
  tipoContenido: 'image/jpeg',
  tamanioBytes: 1000,
  hash: 'a'.repeat(64),
  url: '/evidencias/3',
  subidaEn: '2026-12-01T12:00:00Z',
};

/** Cargaron 2-1 y Camila (visitante) objetó proponiendo 1-1 o 1-2, según `propuesta`. */
const partidoObjetado = (
  fase: FasePartido,
  nombreRonda: string,
  propuesta: [number, number]
): PartidoDetalle => ({
  id: 9,
  torneoId: 1,
  torneo: 'Apertura',
  torneoSlug: null,
  ronda: 1,
  nombreRonda,
  fase,
  posicion: 1,
  estado: 'OBJETADO',
  bye: false,
  local: { inscripcionId: 1, nombre: 'Mica Díaz', puntaje: 2, penales: null, ganador: null },
  visitante: { inscripcionId: 2, nombre: 'Camila Rojas', puntaje: 1, penales: null, ganador: null },
  cancha: null,
  fechaProgramada: null,
  arbitro: null,
  cargadoPor: 'LOCAL',
  resultadoCargadoEn: '2026-12-01T12:00:00Z',
  objecionVenceEn: null,
  miLado: null,
  objecion: {
    lado: 'VISITANTE',
    motivo: 'El segundo gol fue en off side',
    puntajeLocal: propuesta[0],
    puntajeVisitante: propuesta[1],
    penalesLocal: null,
    penalesVisitante: null,
    creadaEn: '2026-12-01T12:05:00Z',
    decision: null,
    justificacion: null,
    resueltaPor: null,
    resueltaEn: null,
    evidenciaId: null,
    laudoHash: null,
  },
  puedoResolver: true,
  puedoSancionar: false,
});

/** Elige lo que propuso quien objetó, la evidencia y una justificación, y abre el modal de confirmación. */
const revisarLaudo = async (partido: PartidoDetalle, onLaudado = vi.fn()) => {
  const user = userEvent.setup();
  render(<ResolverObjecion partido={partido} evidencias={[evidencia]} onLaudado={onLaudado} />);
  await user.click(screen.getByRole('radio', { name: /Foto de Camila Rojas/ }));
  await user.type(screen.getByRole('textbox'), 'Se ve en la foto de la planilla');
  await user.click(screen.getByRole('button', { name: 'Revisar laudo' }));
  return { user, dialogo: await screen.findByRole('dialog', { name: '¿Aplicar laudo arbitral?' }) };
};

describe('ResolverObjecion: el modal del laudo', () => {
  it('en la fase de grupos con empate no habla de llave ni de quién avanza', async () => {
    const { dialogo } = await revisarLaudo(partidoObjetado('GRUPOS', 'Grupo A · Fecha 3', [1, 1]));

    expect(dialogo).toHaveTextContent(
      'El marcador del partido (Grupo A · Fecha 3) pasará de 2 - 1 a 1 - 1. La tabla del grupo se actualiza con este resultado.'
    );
    expect(dialogo).not.toHaveTextContent(/avanza/);
    expect(within(dialogo).getByRole('button', { name: 'Confirmar laudo' })).toBeInTheDocument();
  });

  it('en la fase de grupos con ganador tampoco', async () => {
    const { dialogo } = await revisarLaudo(partidoObjetado('GRUPOS', 'Grupo A · Fecha 3', [1, 2]));

    expect(dialogo).toHaveTextContent('La tabla del grupo se actualiza con este resultado.');
    expect(dialogo).not.toHaveTextContent(/avanza|llave/);
  });

  it('en la llave dice quién avanza, y en la final quién es campeón', async () => {
    const { dialogo } = await revisarLaudo(partidoObjetado('ELIMINACION', 'Semifinal', [1, 2]));

    expect(dialogo).toHaveTextContent(
      'El marcador de la Semifinal pasará de 2 - 1 a 1 - 2 y Camila Rojas avanzará a la ronda siguiente.'
    );
    expect(
      within(dialogo).getByRole('button', { name: 'Confirmar laudo y avanzar llave' })
    ).toBeInTheDocument();
  });

  it('en la final dice quién es campeón', async () => {
    const { dialogo } = await revisarLaudo(partidoObjetado('ELIMINACION', 'Final', [1, 2]));

    expect(dialogo).toHaveTextContent('y Camila Rojas será campeón.');
  });

  it('al confirmar en grupos manda el laudo con el empate', async () => {
    const cuerpos: unknown[] = [];
    const partido = partidoObjetado('GRUPOS', 'Grupo A · Fecha 3', [1, 1]);
    server.use(
      http.post(`${API_URL}/partidos/9/laudo`, async ({ request }) => {
        cuerpos.push(await request.json());
        return HttpResponse.json({ ...partido, estado: 'CORREGIDO' });
      })
    );
    const onLaudado = vi.fn();
    const { user, dialogo } = await revisarLaudo(partido, onLaudado);

    await user.click(within(dialogo).getByRole('checkbox'));
    await user.click(within(dialogo).getByRole('button', { name: 'Confirmar laudo' }));

    await vi.waitFor(() => expect(onLaudado).toHaveBeenCalled());
    expect(cuerpos[0]).toMatchObject({ puntajeLocal: 1, puntajeVisitante: 1, evidenciaId: 3 });
  });
});
