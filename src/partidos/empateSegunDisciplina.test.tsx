import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { CamposMarcador } from './components/CamposMarcador';
import {
  erroresDelMarcador,
  MARCADOR_VACIO,
  payloadDelMarcador,
  reglaDelPartido,
} from './marcador';

const empate = { ...MARCADOR_VACIO, local: '1', visitante: '1' };

describe('PICA-495: el empate según la disciplina', () => {
  it('en tenis no se puede empatar, ni en la llave ni en grupos', () => {
    for (const fase of ['ELIMINACION', 'GRUPOS']) {
      const regla = reglaDelPartido({ fase, definicionEmpate: 'SIN_EMPATE' });
      expect(erroresDelMarcador(empate, regla)).toEqual({
        puntajeVisitante: 'No puede terminar empatado: tiene que haber un ganador.',
      });
      expect(erroresDelMarcador({ ...empate, visitante: '0' }, regla)).toEqual({});
    }
  });

  it('en ajedrez el empate de la llave se define por desempate', () => {
    const regla = reglaDelPartido({ fase: 'ELIMINACION', definicionEmpate: 'DESEMPATE' });
    expect(erroresDelMarcador(empate, regla).penalesLocal).toBe(
      'Con empate, se define por desempate.'
    );
    expect(
      erroresDelMarcador({ ...empate, penalesLocal: '1', penalesVisitante: '1' }, regla)
        .penalesVisitante
    ).toBe('El desempate tiene que definir un ganador.');
    expect(
      payloadDelMarcador({ ...empate, penalesLocal: '2', penalesVisitante: '1' }, regla)
    ).toEqual({
      puntajeLocal: 1,
      puntajeVisitante: 1,
      penalesLocal: 2,
      penalesVisitante: 1,
    });
  });

  it('sin el campo del back sigue la regla de antes: penales', () => {
    const regla = reglaDelPartido({ fase: 'ELIMINACION' });
    expect(erroresDelMarcador(empate, regla).penalesLocal).toBe(
      'Con empate, se define por penales.'
    );
  });

  it('los campos dicen desempate en ajedrez, penales en fútbol y no aparecen en tenis', () => {
    const { rerender } = render(
      <CamposMarcador
        marcador={empate}
        errores={{}}
        onChange={() => undefined}
        regla={reglaDelPartido({ fase: 'ELIMINACION', definicionEmpate: 'DESEMPATE' })}
      />
    );
    expect(screen.getByText('Desempate local')).toBeInTheDocument();
    rerender(
      <CamposMarcador
        marcador={empate}
        errores={{}}
        onChange={() => undefined}
        regla={reglaDelPartido({ fase: 'ELIMINACION', definicionEmpate: 'PENALES' })}
      />
    );
    expect(screen.getByText('Penales local')).toBeInTheDocument();
    rerender(
      <CamposMarcador
        marcador={empate}
        errores={{}}
        onChange={() => undefined}
        regla={reglaDelPartido({ fase: 'ELIMINACION', definicionEmpate: 'SIN_EMPATE' })}
      />
    );
    expect(screen.queryByText(/local$/)).not.toBeInTheDocument();
  });
});
