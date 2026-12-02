import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { BracketTorneo, EstadoPartido, PartidoBracket } from '../../api/torneoApi';
import { Bracket } from './Bracket';

const final = (estado: EstadoPartido, ganaLocal: boolean | null): PartidoBracket => ({
  id: 7,
  ronda: 2,
  posicion: 1,
  estado,
  bye: false,
  local: { inscripcionId: 1, nombre: 'Mica Díaz', puntaje: 2, penales: null, ganador: ganaLocal },
  visitante: {
    inscripcionId: 2,
    nombre: 'Agustín Paz',
    puntaje: 0,
    penales: null,
    ganador: ganaLocal === null ? null : !ganaLocal,
  },
  cancha: null,
  fechaProgramada: null,
  arbitro: null,
});

const conFinal = (partido: PartidoBracket): BracketTorneo => ({
  torneoId: 1,
  semilla: null,
  listaHash: null,
  version: 1,
  rondas: [{ numero: 2, nombre: 'Final', partidos: [partido] }],
});

const mostrar = (bracket: BracketTorneo) =>
  render(
    <MemoryRouter>
      <Bracket bracket={bracket} />
    </MemoryRouter>
  );

describe('Bracket: el campeón', () => {
  it('con la final confirmada, la última columna muestra al campeón', () => {
    mostrar(conFinal(final('CONFIRMADO', true)));

    const columna = screen.getByRole('region', { name: 'Campeón' });
    expect(within(columna).getByText('Mica Díaz')).toBeInTheDocument();
  });

  it('también con la final ganada por W.O.', () => {
    mostrar(conFinal(final('WALKOVER', false)));

    expect(
      within(screen.getByRole('region', { name: 'Campeón' })).getByText('Agustín Paz')
    ).toBeInTheDocument();
  });

  it('mientras la final no está firme, no hay campeón', () => {
    mostrar(conFinal(final('RESULTADO_CARGADO', null)));
    expect(screen.queryByRole('region', { name: 'Campeón' })).not.toBeInTheDocument();

    mostrar(conFinal(final('OBJETADO', null)));
    expect(screen.queryByRole('region', { name: 'Campeón' })).not.toBeInTheDocument();
  });
});
