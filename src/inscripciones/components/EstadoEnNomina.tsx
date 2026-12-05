import React from 'react';
import { Badge } from '../../shared/ui';

/** Dónde está un jugador de la nómina con la invitación del capitán. */
export type EstadoInvitado = 'nuevo' | 'pendiente' | 'acepto';

const TEXTO: Record<EstadoInvitado, { badge: string; ayuda: string }> = {
  nuevo: { badge: 'Invitado', ayuda: 'Le avisamos al guardar' },
  pendiente: { badge: 'Pendiente', ayuda: 'Esperando confirmación...' },
  acepto: { badge: 'Aceptó', ayuda: '' },
};

/**
 * El estado de la invitación de un jugador de la nómina, como en el wireframe de la escuadra: «Invitado» mientras el
 * capitán todavía no guardó, «Pendiente» hasta que acepta y «Aceptó» después. Al capitán no se lo marca.
 */
export const EstadoEnNomina: React.FC<{ estado: EstadoInvitado }> = ({ estado }) => (
  <span className="nomina-estado">
    <Badge tone={estado === 'acepto' ? 'exito' : 'aviso'}>{TEXTO[estado].badge}</Badge>
    {TEXTO[estado].ayuda && <small>{TEXTO[estado].ayuda}</small>}
  </span>
);
