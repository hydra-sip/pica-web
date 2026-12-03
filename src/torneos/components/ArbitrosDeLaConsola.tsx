import React from 'react';
import { Link } from 'react-router-dom';
import { ArbitroDetalle } from '../../api/torneoApi';
import { fechaHora } from '../../shared/formato';
import { Badge } from '../../shared/ui';
import { RESPUESTA_ARBITRO } from '../designaciones';

const nombre = (a: ArbitroDetalle) => `${a.nombres} ${a.apellidos}`;

/** Sin un árbitro que haya aceptado no se sortea (409 SIN_ARBITROS): por qué está desactivado el botón. */
export const motivoSinArbitro = (arbitros: ArbitroDetalle[]): string | null => {
  if (arbitros.some((a) => a.estado === 'ACEPTADO')) return null;
  const pendientes = arbitros.filter((a) => a.estado === 'PENDIENTE').map(nombre);
  if (pendientes.length === 0) {
    return 'Hace falta un árbitro que acepte la designación: designá uno en el paso 2.';
  }
  return `Hace falta que un árbitro acepte la designación: ${pendientes.join(' y ')} todavía no ${
    pendientes.length === 1 ? 'respondió' : 'respondieron'
  }.`;
};

interface ArbitrosDeLaConsolaProps {
  torneoId: number;
  arbitros: ArbitroDetalle[];
}

/**
 * Los árbitros designados y qué respondieron (PICA-490), en la consola: el organizador ve si ya puede sortear sin
 * tocar el botón. Se actualiza sola cuando un árbitro responde (DESIGNACION_RESPONDIDA).
 */
export const ArbitrosDeLaConsola: React.FC<ArbitrosDeLaConsolaProps> = ({ torneoId, arbitros }) => {
  const paso2 = `/torneos/${torneoId}/editar?paso=2`;
  if (arbitros.length === 0) {
    return (
      <p className="torneos-subtitulo">
        Árbitro: todavía no designaste ninguno. <Link to={paso2}>Designar uno</Link>
      </p>
    );
  }
  const todosRechazaron = arbitros.every((a) => a.estado === 'RECHAZADO');
  return (
    <ul className="torneos-consola-arbitros" aria-label="Árbitros del torneo">
      {arbitros.map((a) => (
        <li key={a.usuarioId} className="torneos-subtitulo">
          Árbitro: <strong>{nombre(a)}</strong>{' '}
          <Badge tone={RESPUESTA_ARBITRO[a.estado].tono}>{RESPUESTA_ARBITRO[a.estado].texto}</Badge>
          {a.estado === 'PENDIENTE' && ' · todavía no aceptó la designación'}
          {a.estado === 'ACEPTADO' && a.respondidoEn && ` · el ${fechaHora(a.respondidoEn)}`}
          {a.estado === 'RECHAZADO' && a.motivoRechazo && ` · «${a.motivoRechazo}»`}
        </li>
      ))}
      {todosRechazaron && (
        <li className="torneos-subtitulo">
          <Link to={paso2}>Designar otro árbitro</Link>
        </li>
      )}
    </ul>
  );
};
