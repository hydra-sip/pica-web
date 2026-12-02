import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EvidenciaDetalle } from '../../api/partidoApi';
import { server } from '../../mocks/server';
import { EvidenciasPartido } from './EvidenciasPartido';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8080/api/v1';
const ARCHIVO = `${API_URL}/partidos/9/evidencias/3/archivo`;

const foto: EvidenciaDetalle = {
  id: 3,
  lado: 'LOCAL',
  equipo: 'Mica Díaz',
  tipoContenido: 'image/jpeg',
  tamanioBytes: 2048,
  hash: 'b'.repeat(64),
  url: '/evidencias/3',
  subidaEn: '2026-12-01T12:00:00Z',
};

const mostrar = (evidencia: EvidenciaDetalle = foto) =>
  render(
    <EvidenciasPartido
      partidoId={9}
      evidencias={[evidencia]}
      puedeSubir={false}
      onSubida={() => undefined}
    />
  );

describe('EvidenciasPartido: Ver', () => {
  const revocadas: string[] = [];

  beforeEach(() => {
    revocadas.length = 0;
    // jsdom no implementa las URL de objetos
    Object.assign(URL, {
      createObjectURL: () => 'blob:evidencia-3',
      revokeObjectURL: (url: string) => revocadas.push(url),
    });
  });
  afterEach(() => vi.restoreAllMocks());

  it('muestra la foto en la misma página, sin abrir otra pestaña, y libera el archivo al cerrar', async () => {
    const abrir = vi.spyOn(window, 'open');
    server.use(
      http.get(
        ARCHIVO,
        () => new HttpResponse(new Blob(['jpg']), { headers: { 'Content-Type': 'image/jpeg' } })
      )
    );
    const user = userEvent.setup();
    mostrar();

    await user.click(screen.getByRole('button', { name: 'Ver' }));

    const visor = await screen.findByRole('dialog', { name: 'Foto de Mica Díaz' });
    expect(within(visor).getByRole('img', { name: 'Evidencia de Mica Díaz' })).toHaveAttribute(
      'src',
      'blob:evidencia-3'
    );
    expect(within(visor).getByRole('link', { name: 'Abrir en otra pestaña' })).toHaveAttribute(
      'href',
      'blob:evidencia-3'
    );
    expect(abrir).not.toHaveBeenCalled();

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(revocadas).toEqual(['blob:evidencia-3']);
  });

  it('un video se ve con sus controles', async () => {
    server.use(
      http.get(
        ARCHIVO,
        () => new HttpResponse(new Blob(['mp4']), { headers: { 'Content-Type': 'video/mp4' } })
      )
    );
    const user = userEvent.setup();
    const { baseElement } = mostrar({ ...foto, tipoContenido: 'video/mp4' });

    await user.click(screen.getByRole('button', { name: 'Ver' }));

    await screen.findByRole('dialog', { name: 'Video de Mica Díaz' });
    expect(baseElement.querySelector('video')).toHaveAttribute('src', 'blob:evidencia-3');
  });

  it('si no se puede bajar el archivo, avisa', async () => {
    server.use(
      http.get(ARCHIVO, () =>
        HttpResponse.json(
          { status: 404, codigo: 'EVIDENCIA_NO_ENCONTRADA', detail: 'No existe' },
          { status: 404 }
        )
      )
    );
    const user = userEvent.setup();
    mostrar();

    await user.click(screen.getByRole('button', { name: 'Ver' }));

    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
