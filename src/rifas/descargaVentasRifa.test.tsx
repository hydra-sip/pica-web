import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import { server } from '../mocks/server';
import { DescargaVentasRifa } from './components/DescargaVentasRifa';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8080/api/v1';

describe('Descarga de los números vendidos para el organizador', () => {
  it('baja las ventas de la rifa en CSV y en PDF', async () => {
    const formatos: (string | null)[] = [];
    server.use(
      http.get(`${API_URL}/rifas/7/ventas`, ({ request }) => {
        formatos.push(new URL(request.url).searchParams.get('formato'));
        return new HttpResponse('Ventas de la rifa', { headers: { 'Content-Type': 'text/csv' } });
      })
    );
    // jsdom no implementa las URL de objetos ni la descarga
    Object.assign(URL, { createObjectURL: () => 'blob:ventas', revokeObjectURL: () => undefined });
    const descargas: string[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement
    ) {
      descargas.push(this.download);
    });
    const user = userEvent.setup();
    render(<DescargaVentasRifa rifaId={7} />);

    await user.click(screen.getByRole('button', { name: /Vendidos \(CSV\)/ }));
    await user.click(screen.getByRole('button', { name: /Vendidos \(PDF\)/ }));

    await vi.waitFor(() => expect(descargas).toEqual(['ventas-rifa-7.csv', 'ventas-rifa-7.pdf']));
    expect(formatos).toEqual(['csv', 'pdf']);
  });

  it('si la descarga falla, avisa', async () => {
    server.use(
      http.get(`${API_URL}/rifas/7/ventas`, () =>
        HttpResponse.json(
          { codigo: 'RIFA_NO_ENCONTRADA', detail: 'No existe la rifa 7' },
          { status: 404 }
        )
      )
    );
    const user = userEvent.setup();
    render(<DescargaVentasRifa rifaId={7} />);

    await user.click(screen.getByRole('button', { name: /Vendidos \(CSV\)/ }));

    expect(await screen.findByRole('alert')).toBeInTheDocument();
  });
});
