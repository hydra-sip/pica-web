import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { InscripcionDetalle, inscripcionApi } from '../../api/inscripcionApi';
import { mensajeDeError } from '../../shared/mensajesError';
import { EstadoConAviso } from '../../shared/components/AvisoDeNavegacion';
import { Button, Card } from '../../shared/ui';
import { MENSAJES_INVITACION } from '../mensajesInscripcion';

interface InvitacionPendienteProps {
  /** La inscripción con la `invitacion` de quien mira. */
  inscripcion: InscripcionDetalle;
  /** La inscripción como queda después de aceptar. */
  onAceptada: (inscripcion: InscripcionDetalle) => void;
}

/**
 * Lo que el capitán le propuso a quien mira: sumarse a la nómina del borrador o entrar por un reemplazo. Nadie juega
 * sin aceptar: hasta que responda, la inscripción no se confirma (o el reemplazo no se hace). Rechazar lo saca y lo
 * lleva a Mis inscripciones con el aviso.
 */
export const InvitacionPendiente: React.FC<InvitacionPendienteProps> = ({
  inscripcion,
  onAceptada,
}) => {
  const navigate = useNavigate();
  const [ocupado, setOcupado] = useState<'aceptar' | 'rechazar' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const invitacion = inscripcion.invitacion;
  if (!invitacion) return null;

  const equipo = inscripcion.equipo?.nombre ?? 'el equipo';
  const capitan = inscripcion.nomina?.find((j) => j.id === inscripcion.equipo?.capitanId);
  const quien = capitan ? `${capitan.nombres} ${capitan.apellidos}` : 'El capitán';
  const texto =
    invitacion.tipo === 'REEMPLAZO' && invitacion.sale
      ? `${quien} te propone entrar a ${equipo} en lugar de ${invitacion.sale.nombres} ${invitacion.sale.apellidos}. El cambio se hace cuando aceptes.`
      : `${quien} te sumó a la nómina de ${equipo}. No jugás hasta que aceptes.`;

  const responder = async (accion: 'aceptar' | 'rechazar') => {
    setOcupado(accion);
    setError(null);
    try {
      if (accion === 'aceptar') {
        onAceptada(await inscripcionApi.aceptarInvitacion(inscripcion.id));
      } else {
        await inscripcionApi.rechazarInvitacion(inscripcion.id);
        const estado: EstadoConAviso = {
          aviso: `Rechazaste la invitación a ${equipo} para ${inscripcion.torneo.nombre}.`,
        };
        navigate('/mis-inscripciones', { state: estado });
      }
    } catch (err) {
      setError(mensajeDeError(err, 'No se pudo responder la invitación.', MENSAJES_INVITACION));
    } finally {
      setOcupado(null);
    }
  };

  return (
    <Card className="invitacion-pendiente" role="region" aria-labelledby="invitacion-titulo">
      <h2 id="invitacion-titulo" className="inscripcion-etiqueta">
        {invitacion.tipo === 'REEMPLAZO' ? 'Te proponen un reemplazo' : 'Te invitaron a jugar'}
      </h2>
      <p>{texto}</p>
      {error && (
        <div className="alerta alerta-peligro" role="alert">
          {error}
        </div>
      )}
      <div className="inscripcion-acciones">
        <Button
          onClick={() => responder('aceptar')}
          loading={ocupado === 'aceptar'}
          disabled={ocupado !== null}
        >
          Aceptar
        </Button>
        <Button
          variant="secondary"
          onClick={() => responder('rechazar')}
          loading={ocupado === 'rechazar'}
          disabled={ocupado !== null}
        >
          Rechazar
        </Button>
      </div>
    </Card>
  );
};
