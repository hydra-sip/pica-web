import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import { server } from '../mocks/server';
import { renderRuta } from '../test/renderRuta';
import { VentasRifasPage } from './pages/VentasRifasPage';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8080/api/v1';

/** La pantalla sola, contra las ventas fijas de ventasRifaHandlers. */
const pantalla = async () => {
  const user = userEvent.setup();
  render(<VentasRifasPage />);
  await screen.findByRole('table');
  return user;
};

describe('Ventas de rifas en el backoffice', () => {
  it('soporte entra desde el menú del backoffice', async () => {
    const { user, ubicacion } = await renderRuta('/admin', { usuario: 'soporte' });

    const [link] = await screen.findAllByRole('link', { name: 'Ventas de rifas' });
    await user.click(link);

    expect(ubicacion()).toBe('/admin/rifas/ventas');
    expect(await screen.findByRole('heading', { name: 'Ventas de rifas' })).toBeInTheDocument();
  });

  it('muestra cada número vendido con su comprador y su organizador', async () => {
    await pantalla();

    const filas = within(screen.getByRole('table')).getAllByRole('row').slice(1);
    expect(filas).toHaveLength(4);
    expect(filas[0]).toHaveTextContent('Rifa del club');
    expect(filas[0]).toHaveTextContent('@jperez · DNI 30123456');
    expect(filas[0]).toHaveTextContent('@lfernandez');
    expect(screen.getByText('Mostrando 1 a 4 de 4 ventas')).toBeInTheDocument();
  });

  it('filtra por comprador con el DNI mientras se escribe, y por estado al elegirlo', async () => {
    const user = await pantalla();

    await user.type(screen.getByLabelText('Comprador'), '30123456');
    expect(await screen.findByText('Mostrando 1 a 2 de 2 ventas')).toBeInTheDocument();

    await user.clear(screen.getByLabelText('Comprador'));
    await user.selectOptions(screen.getByLabelText('Estado'), 'REINTEGRADO');
    expect(await screen.findByText('Mostrando 1 a 1 de 1 ventas')).toBeInTheDocument();
    expect(within(screen.getByRole('table')).getByText('Reintegrado')).toBeInTheDocument();
  });

  it('la descarga baja lo filtrado en CSV y en PDF', async () => {
    const pedidos: URLSearchParams[] = [];
    server.use(
      http.get(`${API_URL}/admin/rifas/ventas/archivo`, ({ request }) => {
        pedidos.push(new URL(request.url).searchParams);
        return new HttpResponse('Ventas de rifas', { headers: { 'Content-Type': 'text/csv' } });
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
    const user = await pantalla();

    await user.type(screen.getByLabelText('Rifa'), 'club');
    await screen.findByText('Mostrando 1 a 3 de 3 ventas');
    await user.click(screen.getByRole('button', { name: /Descargar CSV/ }));
    await user.click(screen.getByRole('button', { name: /Descargar PDF/ }));

    await vi.waitFor(() => expect(descargas).toEqual(['ventas-rifas.csv', 'ventas-rifas.pdf']));
    expect(pedidos.map((p) => [p.get('formato'), p.get('rifa')])).toEqual([
      ['csv', 'club'],
      ['pdf', 'club'],
    ]);
  });
});
