import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { IncompleteProfileBanner } from './IncompleteProfileBanner';

const sesion = vi.hoisted(() => ({ datosCompletos: false }));

vi.mock('../../auth/hooks/useAuth', () => ({
  useAuth: () => ({ isAuthenticated: true, user: { datosCompletos: sesion.datosCompletos } }),
}));

const mostrar = (ruta = '/') =>
  render(
    <MemoryRouter initialEntries={[ruta]}>
      <IncompleteProfileBanner />
    </MemoryRouter>
  );

describe('IncompleteProfileBanner', () => {
  it('nombra los cuatro datos que pide el back y no da por faltante ninguno en particular', () => {
    sesion.datosCompletos = false;
    mostrar();

    expect(
      screen.getByText(
        /documento, fecha de nacimiento, domicilio y teléfono: completá los que faltan/
      )
    ).toBeInTheDocument();
    expect(screen.queryByText(/documento y teléfono\)/)).not.toBeInTheDocument();
    expect(screen.getByRole('link')).toHaveAttribute('href', '/mi-perfil');
  });

  it('con el perfil completo o en Mi perfil no aparece', () => {
    sesion.datosCompletos = true;
    const { container } = mostrar();
    expect(container).toBeEmptyDOMElement();

    sesion.datosCompletos = false;
    const enPerfil = mostrar('/mi-perfil');
    expect(enPerfil.container).toBeEmptyDOMElement();
  });
});
