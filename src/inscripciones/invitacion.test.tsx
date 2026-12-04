import { describe, expect, it } from 'vitest';
import { http, HttpResponse } from 'msw';
import { screen, within } from '@testing-library/react';
import type { InscripcionDetalle, InvitacionInscripcion } from '../api/inscripcionApi';
import { server } from '../mocks/server';
import { renderRuta } from '../test/renderRuta';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8080/api/v1';

// El usuario de la sesión de los mocks (id 1) es el invitado; Ana Paz (id 7) es la capitana de Los Halcones.
const YO = { id: 1, username: 'usuario', nombres: 'Usuario', apellidos: 'PICA' };
const ANA = { id: 7, username: 'ana_paz', nombres: 'Ana', apellidos: 'Paz' };
const BETO = { id: 8, username: 'beto', nombres: 'Beto', apellidos: 'Sosa' };

const inscripcion = (
  estado: InscripcionDetalle['estado'],
  invitacion: InvitacionInscripcion | null,
  nomina = [ANA, YO]
): InscripcionDetalle => ({
  id: 777,
  torneoId: 3,
  torneo: { id: 3, nombre: 'Copa Test', slug: 'copa-test', estado: 'INSCRIPCION_ABIERTA' },
  usuarioId: null,
  estado,
  reglamentoAceptadoEn: null,
  creadoEn: '2026-12-01T12:00:00Z',
  modificadoEn: '2026-12-01T12:00:00Z',
  equipo: { id: 4, nombre: 'Los Halcones', capitanId: ANA.id },
  nomina,
  reparto: null,
  rol: 'JUGADOR',
  pendientes: invitacion?.tipo === 'NOMINA' ? [YO.id] : [],
  invitacion,
});

/** GET de la 777 con `primera`; al aceptar devuelve `despues`. Los reemplazos, vacíos. */
const conLaInscripcion = (primera: InscripcionDetalle, despues?: InscripcionDetalle) => {
  server.use(
    http.get(`${API_URL}/inscripciones/777`, () => HttpResponse.json(primera)),
    http.get(`${API_URL}/inscripciones/777/reemplazos`, () => HttpResponse.json([])),
    http.put(`${API_URL}/inscripciones/777/invitacion`, () =>
      HttpResponse.json(despues ?? primera)
    ),
    http.delete(
      `${API_URL}/inscripciones/777/invitacion`,
      () => new HttpResponse(null, { status: 204 })
    )
  );
};

describe('la invitación de un capitán', () => {
  it('a la nómina: dice quién lo sumó, lo marca pendiente y al aceptar desaparece', async () => {
    conLaInscripcion(
      inscripcion('BORRADOR', { tipo: 'NOMINA', sale: null }),
      inscripcion('BORRADOR', null)
    );
    const { user } = await renderRuta('/inscripciones/777');

    expect(
      await screen.findByRole('heading', { name: 'Te invitaron a jugar' })
    ).toBeInTheDocument();
    expect(
      screen.getByText('Ana Paz te sumó a la nómina de Los Halcones. No jugás hasta que aceptes.')
    ).toBeInTheDocument();
    const filas = within(screen.getByRole('list', { name: 'Nómina' })).getAllByRole('listitem');
    expect(filas[1]).toHaveTextContent('Pendiente');

    await user.click(screen.getByRole('button', { name: 'Aceptar' }));

    expect(await screen.findByRole('heading', { name: 'Mi inscripción' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Te invitaron a jugar' })).not.toBeInTheDocument();
    expect(
      within(screen.getByRole('list', { name: 'Nómina' })).queryByText('Pendiente')
    ).toBeNull();
  });

  it('un reemplazo dice a quién reemplaza', async () => {
    conLaInscripcion(inscripcion('CONFIRMADA', { tipo: 'REEMPLAZO', sale: BETO }, [ANA, BETO]));
    await renderRuta('/inscripciones/777');

    expect(
      await screen.findByRole('heading', { name: 'Te proponen un reemplazo' })
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        'Ana Paz te propone entrar a Los Halcones en lugar de Beto Sosa. El cambio se hace cuando aceptes.'
      )
    ).toBeInTheDocument();
  });

  it('al rechazar vuelve a Mis inscripciones con el aviso', async () => {
    conLaInscripcion(inscripcion('BORRADOR', { tipo: 'NOMINA', sale: null }));
    const { user, ubicacion } = await renderRuta('/inscripciones/777');

    await user.click(await screen.findByRole('button', { name: 'Rechazar' }));

    expect(
      await screen.findByText('Rechazaste la invitación a Los Halcones para Copa Test.')
    ).toBeInTheDocument();
    expect(ubicacion()).toBe('/mis-inscripciones');
  });

  it('si la invitación ya no está, lo dice', async () => {
    conLaInscripcion(inscripcion('BORRADOR', { tipo: 'NOMINA', sale: null }));
    server.use(
      http.put(`${API_URL}/inscripciones/777/invitacion`, () =>
        HttpResponse.json(
          { status: 404, codigo: 'INVITACION_NO_ENCONTRADA', detail: 'No' },
          { status: 404 }
        )
      )
    );
    const { user } = await renderRuta('/inscripciones/777');

    await user.click(await screen.findByRole('button', { name: 'Aceptar' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Esta invitación ya no está: la respondiste o el capitán la cambió.'
    );
  });
});
