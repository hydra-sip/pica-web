import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ReservaRifa } from '../../api/rifaApi';
import { PagoRifa } from './PagoRifa';

const props = {
  rifaTitulo: 'Rifa de la Copa',
  compra: null,
  pagando: false,
  error: null,
  onPagar: () => undefined,
  onCancelar: () => undefined,
  onCerrar: () => undefined,
};

const reservaHasta = (venceEn: number): ReservaRifa => ({
  rifaId: 1,
  numeros: [7],
  precioNumero: 500,
  monto: 500,
  pctGastosAdministrativos: 10,
  gastosAdministrativos: 50,
  total: 550,
  venceEn: new Date(venceEn).toISOString(),
});

describe('PagoRifa: el reloj de la reserva', () => {
  afterEach(() => vi.restoreAllMocks());

  it('arranca en lo que dura la reserva aunque la rifa esté abierta hace rato', () => {
    const alAbrirLaRifa = Date.now();
    const ahora = vi.spyOn(Date, 'now').mockReturnValue(alAbrirLaRifa);
    const { rerender } = render(
      <MemoryRouter>
        <PagoRifa {...props} reserva={null} />
      </MemoryRouter>
    );

    // un minuto y medio eligiendo números, y después «Comprar»: el back la reserva por 10 minutos
    const alComprar = alAbrirLaRifa + 90_000;
    ahora.mockReturnValue(alComprar);
    rerender(
      <MemoryRouter>
        <PagoRifa {...props} reserva={reservaHasta(alComprar + 10 * 60_000)} />
      </MemoryRouter>
    );

    expect(
      screen.getByText('Tus números quedan reservados 10:00 mientras pagás.')
    ).toBeInTheDocument();
  });
});
